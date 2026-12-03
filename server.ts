import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  addItemsToBook,
  deleteBook,
  getBookWithRawText,
  getBootstrapData,
  incrementActivityCounter,
  resetAllProgress,
  saveQuizAttempt,
  saveStory,
  saveUploadedBookAndItems,
  toggleItemCompletion,
  toggleStoryCompletion,
  UPLOADS_DIR,
  upsertFlashcardReview,
} from './server/db.ts';
import {
  extractPdfLearningContent,
  generateExtraLessonItemsFromBook,
  generateSpeechWavBase64,
  generateStoryFromBookContent,
  transcribeArabicAudio,
} from './server/gemini.ts';
import type { FlashcardQuality, LearningItem } from './src/types/learning.ts';
import { calculatePronunciationScore, computeNextFlashcardState } from './src/utils/learningLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const safeExt = path.extname(file.originalname).toLowerCase() === '.pdf' ? '.pdf' : '.pdf';
      cb(null, `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('تەنها فایلی PDF پەسەند دەکرێت.'));
    }
  },
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '15mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/assets', express.static(path.resolve(__dirname, 'public/assets')));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/bootstrap', (_req, res) => {
    try {
      const data = getBootstrapData();
      res.json(data);
    } catch (err) {
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'هەڵە لە خوێندنەوەی داتابەیس ڕوویدا.' });
    }
  });

  app.post('/api/pdfs/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'تکایە سەرەتا فایلی PDF هەڵبژێرە.' });
      }

      const rawOriginalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      const customTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const customAuthor = typeof req.body?.author === 'string' ? req.body.author.trim() : '';
      const cleanTitle = customTitle || rawOriginalName.replace(/\.pdf$/i, '') || 'کتێبی نوێی PDF';
      const bookId = `book-${Date.now()}`;
      const buffer = fs.readFileSync(req.file.path);

      const extracted = await extractPdfLearningContent(buffer, bookId, cleanTitle);

      saveUploadedBookAndItems(
        {
          id: bookId,
          title: cleanTitle,
          author: customAuthor || 'بەکارهێنەر',
          fileName: rawOriginalName,
          fileUrl: `/uploads/${req.file.filename}`,
          pageCount: extracted.pageCount,
          isPreloaded: false,
          extractedSummary: extracted.summary,
          rawText: extracted.rawText,
          createdAt: new Date().toISOString(),
        },
        extracted.items
      );

      const bootstrap = getBootstrapData();
      res.json({
        bookId,
        extractedCount: extracted.items.length,
        bootstrap,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('PDF upload error:', msg);
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      if (msg.includes('GEMINI_API_KEY_MISSING')) {
        return res.status(503).json({
          error: 'بۆ خوێندنەوەی فایلە سکانکراوەکانی PDF پێویستە کلیلی GEMINI_API_KEY لە سێرڤەر چالاک بێت، یان فایلی PDF بە دەقی نووسراو باربکە.',
        });
      }
      if (msg.includes('PDF_EXTRACTION_REQUIRES_TEXT_OR_API')) {
        return res.status(422).json({
          error: 'نەتوانرا دەقی وشە و ڕستەکان لەم PDFـە بخوێنرێتەوە. دڵنیابە فایلەکە دەق یان وێنەی ڕوونی تێدایە.',
        });
      }
      res.status(500).json({ error: 'کێشە لە خوێندنەوەی فایلی PDF ڕوویدا: ' + msg });
    }
  });

  app.post('/api/pdfs/:id/generate', async (req, res) => {
    try {
      const bookId = req.params.id;
      const mode = req.body?.mode as 'story' | 'lesson';
      const book = getBookWithRawText(bookId);
      if (!book) {
        return res.status(404).json({ error: 'ئەم کتێبە لە داتابەیسدا نەدۆزرایەوە.' });
      }

      const bootstrap = getBootstrapData();
      const bookItems = bootstrap.items.filter((i) => i.bookId === bookId);

      if (mode === 'story') {
        const story = await generateStoryFromBookContent(bookId, book.title, book.rawText, bookItems);
        saveStory(story);
        return res.json({ story, bootstrap: getBootstrapData() });
      }

      if (mode === 'lesson') {
        const newItems = await generateExtraLessonItemsFromBook(
          bookId,
          book.title,
          book.rawText,
          bookItems
        );
        addItemsToBook(newItems);
        return res.json({ addedCount: newItems.length, bootstrap: getBootstrapData() });
      }

      return res.status(400).json({ error: 'جۆری دروستکردن نادروستە.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('PDF generate error:', msg);
      if (msg.includes('GEMINI_API_KEY_MISSING')) {
        return res.status(503).json({
          error: 'خزمەتگوزاریی ژیریی دەستکرد بۆ دروستکردنی چیرۆک و وانەی نوێ پێویستی بە GEMINI_API_KEY هەیە لە سێرڤەر.',
        });
      }
      res.status(500).json({ error: 'دروستکردنی ناوەڕۆک لە PDF سەرکەوتوو نەبوو: ' + msg });
    }
  });

  app.delete('/api/pdfs/:id', (req, res) => {
    const deleted = deleteBook(req.params.id);
    if (!deleted) {
      return res.status(400).json({ error: 'ئەم کتێبە سەرەکییە ناسڕدرێتەوە یان بوونی نییە.' });
    }
    res.json({ ok: true, bootstrap: getBootstrapData() });
  });

  app.post('/api/items', (req, res) => {
    const { bookId, type, category, kurdish, iraqiArabic, iraqiPhonetic, msaArabic } = req.body ?? {};
    if (!bookId || !kurdish || !msaArabic) {
      return res.status(400).json({ error: 'تکایە واتای کوردی و ڕستەی عەرەبی پڕبکەرەوە.' });
    }
    const item: LearningItem = {
      id: `item-custom-${Date.now()}`,
      bookId: String(bookId),
      type: type === 'word' ? 'word' : 'sentence',
      category: String(category || 'وانەی تایبەت'),
      kurdish: String(kurdish).trim(),
      msaArabic: String(msaArabic).trim(),
      iraqiArabic: String(iraqiArabic || msaArabic).trim(),
      iraqiPhonetic: String(iraqiPhonetic || iraqiArabic || msaArabic).trim(),
      isCompleted: false,
      createdAt: new Date().toISOString(),
    };
    addItemsToBook([item]);
    res.json({ item, bootstrap: getBootstrapData() });
  });

  app.post('/api/progress/item', (req, res) => {
    const { itemId, completed } = req.body ?? {};
    if (!itemId) return res.status(400).json({ error: 'itemId پێویستە' });
    toggleItemCompletion(String(itemId), Boolean(completed));
    res.json({ ok: true, bootstrap: getBootstrapData() });
  });

  app.post('/api/progress/story', (req, res) => {
    const { storyId, completed } = req.body ?? {};
    if (!storyId) return res.status(400).json({ error: 'storyId پێویستە' });
    toggleStoryCompletion(String(storyId), Boolean(completed));
    res.json({ ok: true, bootstrap: getBootstrapData() });
  });

  app.post('/api/progress/activity', (req, res) => {
    const { kind } = req.body ?? {};
    if (kind !== 'listening_sessions' && kind !== 'speaking_sessions') {
      return res.status(400).json({ error: 'جۆری چالاکی نادروستە' });
    }
    incrementActivityCounter(kind);
    res.json({ ok: true, bootstrap: getBootstrapData() });
  });

  app.post('/api/progress/reset', (_req, res) => {
    resetAllProgress();
    res.json({ ok: true, bootstrap: getBootstrapData() });
  });

  app.post('/api/flashcards/review', (req, res) => {
    const { itemId, quality } = req.body ?? {};
    if (!itemId || !['again', 'medium', 'known'].includes(quality)) {
      return res.status(400).json({ error: 'داتای کارتی بیرخستنەوە نادروستە.' });
    }
    const currentData = getBootstrapData();
    const existing = currentData.flashcards.find((f) => f.itemId === itemId);
    const updated = computeNextFlashcardState(existing, String(itemId), quality as FlashcardQuality);
    upsertFlashcardReview(updated);
    res.json({ review: updated, bootstrap: getBootstrapData() });
  });

  app.post('/api/quizzes/submit', (req, res) => {
    const { bookId, category, score, total } = req.body ?? {};
    const numScore = Number(score);
    const numTotal = Number(total);
    if (!Number.isFinite(numScore) || !Number.isFinite(numTotal) || numTotal <= 0) {
      return res.status(400).json({ error: 'ئەنجامی تاقیکردنەوە نادروستە.' });
    }
    const percentage = Math.round((numScore / numTotal) * 100);
    const attempt = {
      id: `quiz-${Date.now()}`,
      bookId: String(bookId || 'all'),
      category: String(category || 'هەموو بەشەکان'),
      score: numScore,
      total: numTotal,
      percentage,
      createdAt: new Date().toISOString(),
    };
    saveQuizAttempt(attempt);
    res.json({ attempt, bootstrap: getBootstrapData() });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const { text, lang } = req.body ?? {};
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'دەق پێویستە.' });
      }
      const normalizedLang = lang === 'ckb' ? 'ckb' : 'ar';
      const audioBase64 = await generateSpeechWavBase64(text, normalizedLang);
      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(503).json({
        fallbackSpeech: true,
        error: msg.includes('GEMINI_API_KEY_MISSING')
          ? 'کلیلی دەنگی سێرڤەر ئامادە نییە، دەنگی وێبگەڕ بەکاردێت.'
          : msg,
      });
    }
  });

  app.post('/api/speaking/evaluate', async (req, res) => {
    try {
      const { audioBase64, mimeType, targetText } = req.body ?? {};
      if (!audioBase64 || !targetText) {
        return res.status(400).json({ error: 'دەنگ و ڕستەی مەبەست پێویستن.' });
      }
      const transcript = await transcribeArabicAudio(String(audioBase64), String(mimeType || 'audio/webm'));
      const evaluation = calculatePronunciationScore(String(targetText), transcript);
      incrementActivityCounter('speaking_sessions');
      res.json({ transcript, evaluation, bootstrap: getBootstrapData() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(503).json({ error: 'هەڵسەنگاندنی دەنگی سێرڤەر بەردەست نییە: ' + msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kurdish Arabic Learning server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
