import { GoogleGenAI, Type } from '@google/genai';
import { createRequire } from 'module';
import type { LearningItem, Story } from '../src/types/learning.ts';
import { parseTextLinesToItems } from '../src/utils/learningLogic.ts';

const require = createRequire(import.meta.url);
// pdf-parse v1 exports a function directly
const pdfParse = require('pdf-parse') as (buffer: Buffer) => Promise<{
  numpages: number;
  text: string;
}>;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsAi: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

const ttsCache = new Map<string, string>();

export async function generateSpeechWavBase64(
  text: string,
  lang: 'ar' | 'ckb'
): Promise<string> {
  const cleanText = text.trim().slice(0, 450);
  const cacheKey = `${lang}:${cleanText}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) return cached;

  const ttsAi = getTtsClient();
  const style =
    lang === 'ar'
      ? 'Clear, warm Arabic language teacher reading naturally at moderate speed'
      : 'Clear, natural Sorani Kurdish speaker pronouncing gently and clearly';

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: { style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: lang === 'ar' ? 'Kore' : 'Zephyr' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('TTS_EMPTY_AUDIO');
  }

  if (ttsCache.size >= 150) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(cacheKey, base64Audio);
  return base64Audio;
}

export async function extractPdfLearningContent(
  buffer: Buffer,
  bookId: string,
  titleHint: string
): Promise<{
  pageCount: number;
  summary: string;
  rawText: string;
  items: LearningItem[];
}> {
  let parsedText = '';
  let pageCount = 1;

  try {
    const parsed = await pdfParse(buffer);
    pageCount = Math.max(1, parsed.numpages || 1);
    parsedText = (parsed.text || '').trim();
  } catch {
    parsedText = '';
  }

  // Deterministic text-line extraction if digital PDF contains structured rows
  const deterministicItems = parsedText.length > 20 ? parseTextLinesToItems(parsedText, titleHint) : [];

  // Use Gemini multimodal PDF analysis to read all words & sentences (supports scanned PDFs + Arabic/Kurdish translation)
  if (process.env.GEMINI_API_KEY && buffer.length <= 24 * 1024 * 1024) {
    const ai = getAiClient();
    const prompt = `تۆ مامۆستایەکی پسپۆڕی زمانی عەرەبی (قەواعدی و جڵفەی عێراقی) و کوردیی سۆرانیت.
ئەم فایلی PDFـە بخوێنەرەوە و هەموو وشە و ڕستە گرنگەکانی ناوی دەربهێنە (تا ٣٥ دانە لە ڕستە و وشەکان).
بۆ هەر وشە یان ڕستەیەک:
- type: یان "word" یان "sentence"
- category: ناوی بەشەکە بە کوردیی سۆرانی (بۆ نموونە: سڵاوەکان، بازاڕ، خواردن، گەشت، خێزان، یان ناونیشانی بابەتەکە)
- kurdish: واتا بە کوردیی سۆرانی ڕوون و دروست
- msaArabic: ڕستە یان وشەکە بە عەرەبی قەواعدی (فصحى)
- iraqiArabic: بەرامبەرەکەی بە شێوەزاری جڵفەی عێراقی بە پیتی عەرەبی
- iraqiPhonetic: خوێندنەوەی جڵفەی عێراقی بە پیتی کوردی
لە summary کورتەیەکی ٢-٣ ڕستەیی بە کوردیی سۆرانی بنووسە لەسەر ناوەڕۆکی کتێبەکە.
هەروەها لە extractedText دەقە خوێندراوەکەی ناو لاپەڕەکان دابنێ.`;

    const contentsParts =
      parsedText.length > 400
        ? [{ text: `${prompt}\n\nدەقی ناو PDF:\n${parsedText.slice(0, 28000)}` }]
        : [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: buffer.toString('base64'),
              },
            },
            { text: prompt },
          ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts: contentsParts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            extractedText: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  category: { type: Type.STRING },
                  kurdish: { type: Type.STRING },
                  msaArabic: { type: Type.STRING },
                  iraqiArabic: { type: Type.STRING },
                  iraqiPhonetic: { type: Type.STRING },
                },
                required: ['type', 'category', 'kurdish', 'msaArabic', 'iraqiArabic', 'iraqiPhonetic'],
              },
            },
          },
          required: ['summary', 'items'],
        },
      },
    });

    const parsedJson = JSON.parse((response.text ?? '{}').trim()) as {
      summary?: string;
      extractedText?: string;
      items?: Array<{
        type: string;
        category: string;
        kurdish: string;
        msaArabic: string;
        iraqiArabic: string;
        iraqiPhonetic: string;
      }>;
    };

    const now = new Date().toISOString();
    const mappedItems: LearningItem[] = (parsedJson.items ?? [])
      .filter((x) => x.kurdish && (x.msaArabic || x.iraqiArabic))
      .map((x, idx) => ({
        id: `item-${bookId}-${Date.now()}-${idx}`,
        bookId,
        type: x.type === 'word' ? 'word' : 'sentence',
        category: x.category || titleHint || 'وانەی PDF',
        kurdish: x.kurdish.trim(),
        msaArabic: (x.msaArabic || x.iraqiArabic).trim(),
        iraqiArabic: (x.iraqiArabic || x.msaArabic).trim(),
        iraqiPhonetic: (x.iraqiPhonetic || x.iraqiArabic || x.msaArabic).trim(),
        isCompleted: false,
        createdAt: now,
      }));

    if (mappedItems.length > 0) {
      return {
        pageCount,
        summary: parsedJson.summary || `فایلی ${titleHint} خوێندرایەوە و ${mappedItems.length} وشە و ڕستەی لێ دەرهێنرا.`,
        rawText: (parsedJson.extractedText || parsedText || '').slice(0, 40000),
        items: mappedItems,
      };
    }
  }

  // Fallback when digital text PDF has parsable lines without Gemini API key
  if (deterministicItems.length > 0) {
    const now = new Date().toISOString();
    const mapped: LearningItem[] = deterministicItems.map((d, idx) => ({
      id: `item-${bookId}-${Date.now()}-${idx}`,
      bookId,
      type: d.type,
      category: d.category,
      kurdish: d.kurdish,
      iraqiArabic: d.iraqiArabic,
      iraqiPhonetic: d.iraqiPhonetic,
      msaArabic: d.msaArabic,
      isCompleted: false,
      createdAt: now,
    }));
    return {
      pageCount,
      summary: `لە دەقی فایلی ${titleHint} بە سەرکەوتوویی ${mapped.length} وشە و ڕستە دەرهێنران.`,
      rawText: parsedText.slice(0, 40000),
      items: mapped,
    };
  }

  throw new Error('PDF_EXTRACTION_REQUIRES_TEXT_OR_API');
}

export async function generateStoryFromBookContent(
  bookId: string,
  bookTitle: string,
  rawText: string,
  existingItems: LearningItem[]
): Promise<Story> {
  const ai = getAiClient();
  const sampleContext = existingItems
    .slice(0, 25)
    .map((i) => `${i.kurdish} | ${i.iraqiArabic} | ${i.msaArabic}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `بە پشتبەستن بە ناوەڕۆکی ئەم کتێبەی PDF ("${bookTitle}")، چیرۆکێکی فێرکاریی ڕۆژانەی سەرنجڕاکێش و ئاسان بە عەرەبی قەواعدی و جڵفەی عێراقی دروست بکە لەگەڵ وەرگێڕانی کوردیی سۆرانی لە ژێر هەموو ڕستەیەکدا.
چیرۆکەکە ٥ تا ٦ ڕستەی گفتوگۆی ڕێکوپێک بێت.
ناوەڕۆکی بەردەست لە کتێبەکە:
${sampleContext}
${rawText.slice(0, 4000)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          titleKu: { type: Type.STRING },
          titleAr: { type: Type.STRING },
          level: { type: Type.STRING },
          category: { type: Type.STRING },
          lines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                arabicMsa: { type: Type.STRING },
                arabicIraqi: { type: Type.STRING },
                iraqiPhonetic: { type: Type.STRING },
                kurdish: { type: Type.STRING },
              },
              required: ['arabicMsa', 'arabicIraqi', 'iraqiPhonetic', 'kurdish'],
            },
          },
        },
        required: ['titleKu', 'titleAr', 'category', 'lines'],
      },
    },
  });

  const data = JSON.parse((response.text ?? '{}').trim()) as {
    titleKu?: string;
    titleAr?: string;
    level?: string;
    category?: string;
    lines?: Array<{
      arabicMsa: string;
      arabicIraqi: string;
      iraqiPhonetic: string;
      kurdish: string;
    }>;
  };

  if (!data.lines || data.lines.length === 0) {
    throw new Error('STORY_GENERATION_FAILED');
  }

  const level: Story['level'] =
    data.level === 'ناوەندی' || data.level === 'پێشکەوتوو' ? data.level : 'سەرەتایی';

  return {
    id: `story-${Date.now()}`,
    bookId,
    titleKu: data.titleKu || `چیرۆکێک لە ${bookTitle}`,
    titleAr: data.titleAr || 'قصة تعليمية جديدة',
    level,
    category: data.category || 'چیرۆکی PDF',
    lines: data.lines.map((l, idx) => ({
      id: `sl-${Date.now()}-${idx}`,
      arabicMsa: l.arabicMsa,
      arabicIraqi: l.arabicIraqi,
      iraqiPhonetic: l.iraqiPhonetic,
      kurdish: l.kurdish,
    })),
    isCompleted: false,
    createdAt: new Date().toISOString(),
  };
}

export async function generateExtraLessonItemsFromBook(
  bookId: string,
  bookTitle: string,
  rawText: string,
  existingItems: LearningItem[]
): Promise<LearningItem[]> {
  const ai = getAiClient();
  const existingPreview = existingItems
    .slice(0, 20)
    .map((i) => i.kurdish)
    .join('، ');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `لە ناوەڕۆکی کتێبی ("${bookTitle}") ٨ وشە و ڕستەی نوێ و بەسوودی جیاواز دروست بکە کە دووبارە نەبنەوە لەمانە: [${existingPreview}].
بۆ هەر دانەیەک عەرەبی قەواعدی، جڵفەی عێراقی، خوێندنەوەی کوردی، و وەرگێڕانی کوردیی سۆرانی دابنێ.
سەرچاوەی کتێب:
${rawText.slice(0, 6000)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            category: { type: Type.STRING },
            kurdish: { type: Type.STRING },
            msaArabic: { type: Type.STRING },
            iraqiArabic: { type: Type.STRING },
            iraqiPhonetic: { type: Type.STRING },
          },
          required: ['type', 'category', 'kurdish', 'msaArabic', 'iraqiArabic', 'iraqiPhonetic'],
        },
      },
    },
  });

  const arr = JSON.parse((response.text ?? '[]').trim()) as Array<{
    type: string;
    category: string;
    kurdish: string;
    msaArabic: string;
    iraqiArabic: string;
    iraqiPhonetic: string;
  }>;

  const now = new Date().toISOString();
  return arr
    .filter((x) => x.kurdish && x.msaArabic)
    .map((x, idx) => ({
      id: `item-gen-${Date.now()}-${idx}`,
      bookId,
      type: x.type === 'word' ? 'word' : 'sentence',
      category: x.category || 'وانەی دروستکراو',
      kurdish: x.kurdish.trim(),
      msaArabic: x.msaArabic.trim(),
      iraqiArabic: (x.iraqiArabic || x.msaArabic).trim(),
      iraqiPhonetic: (x.iraqiPhonetic || x.iraqiArabic || x.msaArabic).trim(),
      isCompleted: false,
      createdAt: now,
    }));
}

export async function transcribeArabicAudio(audioBase64: string, mimeType: string): Promise<string> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType || 'audio/webm',
            data: audioBase64,
          },
        },
        {
          text: 'Transcribe only the exact spoken Arabic words in Arabic script without commentary.',
        },
      ],
    },
  });
  return (response.text ?? '').trim();
}
