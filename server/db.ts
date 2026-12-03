import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  ActivityCounters,
  BootstrapPayload,
  FlashcardReview,
  LearningItem,
  PdfBook,
  QuizAttempt,
  Story,
} from '../src/types/learning.ts';
import { SEED_BOOKS, SEED_ITEMS, SEED_STORIES } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'learning.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS books (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    page_count INTEGER NOT NULL DEFAULT 1,
    is_preloaded INTEGER NOT NULL DEFAULT 0,
    extracted_summary TEXT NOT NULL DEFAULT '',
    raw_text TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('word', 'sentence')),
    category TEXT NOT NULL,
    kurdish TEXT NOT NULL,
    iraqi_arabic TEXT NOT NULL,
    iraqi_phonetic TEXT NOT NULL,
    msa_arabic TEXT NOT NULL,
    notes TEXT,
    is_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS stories (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL,
    title_ku TEXT NOT NULL,
    title_ar TEXT NOT NULL,
    level TEXT NOT NULL,
    category TEXT NOT NULL,
    lines_json TEXT NOT NULL,
    is_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS flashcards (
    item_id TEXT PRIMARY KEY,
    ease_factor REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    repetitions INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'new',
    next_review_at TEXT NOT NULL,
    last_reviewed_at TEXT NOT NULL,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL,
    category TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    percentage INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_state (
    key TEXT PRIMARY KEY,
    value INTEGER NOT NULL DEFAULT 0
  );
`);

function seedInitialData() {
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM books').get() as { c: number }).c;
  if (existingCount > 0) return;

  const insertBook = db.prepare(`
    INSERT INTO books (id, title, author, file_name, file_url, page_count, is_preloaded, extracted_summary, raw_text, created_at)
    VALUES (@id, @title, @author, @fileName, @fileUrl, @pageCount, @isPreloaded, @extractedSummary, @rawText, @createdAt)
  `);

  const insertItem = db.prepare(`
    INSERT INTO items (id, book_id, type, category, kurdish, iraqi_arabic, iraqi_phonetic, msa_arabic, notes, is_completed, created_at)
    VALUES (@id, @bookId, @type, @category, @kurdish, @iraqiArabic, @iraqiPhonetic, @msaArabic, @notes, @isCompleted, @createdAt)
  `);

  const insertStory = db.prepare(`
    INSERT INTO stories (id, book_id, title_ku, title_ar, level, category, lines_json, is_completed, created_at)
    VALUES (@id, @bookId, @titleKu, @titleAr, @level, @category, @linesJson, @isCompleted, @createdAt)
  `);

  const insertActivity = db.prepare(`INSERT OR IGNORE INTO activity_state (key, value) VALUES (?, ?)`);

  const tx = db.transaction(() => {
    for (const b of SEED_BOOKS) {
      insertBook.run({
        id: b.id,
        title: b.title,
        author: b.author,
        fileName: b.fileName,
        fileUrl: b.fileUrl,
        pageCount: b.pageCount,
        isPreloaded: b.isPreloaded ? 1 : 0,
        extractedSummary: b.extractedSummary,
        rawText: b.rawText,
        createdAt: b.createdAt,
      });
    }

    for (const it of SEED_ITEMS) {
      insertItem.run({
        id: it.id,
        bookId: it.bookId,
        type: it.type,
        category: it.category,
        kurdish: it.kurdish,
        iraqiArabic: it.iraqiArabic,
        iraqiPhonetic: it.iraqiPhonetic,
        msaArabic: it.msaArabic,
        notes: it.notes ?? null,
        isCompleted: it.isCompleted ? 1 : 0,
        createdAt: it.createdAt,
      });
    }

    for (const st of SEED_STORIES) {
      insertStory.run({
        id: st.id,
        bookId: st.bookId,
        titleKu: st.titleKu,
        titleAr: st.titleAr,
        level: st.level,
        category: st.category,
        linesJson: JSON.stringify(st.lines),
        isCompleted: st.isCompleted ? 1 : 0,
        createdAt: st.createdAt,
      });
    }

    insertActivity.run('listening_sessions', 0);
    insertActivity.run('speaking_sessions', 0);
    insertActivity.run('streak_days', 1);
  });

  tx();
}

seedInitialData();

export function getBootstrapData(): BootstrapPayload {
  const bookRows = db
    .prepare(`
      SELECT b.*,
        (SELECT COUNT(*) FROM items i WHERE i.book_id = b.id) AS item_count,
        (SELECT COUNT(*) FROM stories s WHERE s.book_id = b.id) AS story_count
      FROM books b
      ORDER BY b.is_preloaded DESC, b.created_at DESC
    `)
    .all() as Array<Record<string, unknown>>;

  const books: PdfBook[] = bookRows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    author: String(r.author),
    fileName: String(r.file_name),
    fileUrl: String(r.file_url),
    pageCount: Number(r.page_count),
    itemCount: Number(r.item_count ?? 0),
    storyCount: Number(r.story_count ?? 0),
    isPreloaded: Boolean(r.is_preloaded),
    extractedSummary: String(r.extracted_summary ?? ''),
    createdAt: String(r.created_at),
  }));

  const itemRows = db
    .prepare('SELECT * FROM items ORDER BY created_at DESC, id ASC')
    .all() as Array<Record<string, unknown>>;

  const items: LearningItem[] = itemRows.map((r) => ({
    id: String(r.id),
    bookId: String(r.book_id),
    type: r.type === 'word' ? 'word' : 'sentence',
    category: String(r.category),
    kurdish: String(r.kurdish),
    iraqiArabic: String(r.iraqi_arabic),
    iraqiPhonetic: String(r.iraqi_phonetic),
    msaArabic: String(r.msa_arabic),
    notes: r.notes ? String(r.notes) : undefined,
    isCompleted: Boolean(r.is_completed),
    createdAt: String(r.created_at),
  }));

  const storyRows = db
    .prepare('SELECT * FROM stories ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const stories: Story[] = storyRows.map((r) => ({
    id: String(r.id),
    bookId: String(r.book_id),
    titleKu: String(r.title_ku),
    titleAr: String(r.title_ar),
    level: (r.level as Story['level']) ?? 'سەرەتایی',
    category: String(r.category),
    lines: JSON.parse(String(r.lines_json || '[]')),
    isCompleted: Boolean(r.is_completed),
    createdAt: String(r.created_at),
  }));

  const flashRows = db.prepare('SELECT * FROM flashcards').all() as Array<Record<string, unknown>>;
  const flashcards: FlashcardReview[] = flashRows.map((r) => ({
    itemId: String(r.item_id),
    easeFactor: Number(r.ease_factor),
    intervalDays: Number(r.interval_days),
    repetitions: Number(r.repetitions),
    status: (r.status as FlashcardReview['status']) ?? 'new',
    nextReviewAt: String(r.next_review_at),
    lastReviewedAt: String(r.last_reviewed_at),
  }));

  const quizRows = db
    .prepare('SELECT * FROM quiz_attempts ORDER BY created_at DESC LIMIT 30')
    .all() as Array<Record<string, unknown>>;

  const quizAttempts: QuizAttempt[] = quizRows.map((r) => ({
    id: String(r.id),
    bookId: String(r.book_id),
    category: String(r.category),
    score: Number(r.score),
    total: Number(r.total),
    percentage: Number(r.percentage),
    createdAt: String(r.created_at),
  }));

  const actRows = db.prepare('SELECT key, value FROM activity_state').all() as Array<{
    key: string;
    value: number;
  }>;
  const actMap = new Map(actRows.map((a) => [a.key, a.value]));

  const activity: ActivityCounters = {
    listeningSessions: actMap.get('listening_sessions') ?? 0,
    speakingSessions: actMap.get('speaking_sessions') ?? 0,
    streakDays: Math.max(1, actMap.get('streak_days') ?? 1),
  };

  return { books, items, stories, flashcards, quizAttempts, activity };
}

export function getBookWithRawText(bookId: string): (PdfBook & { rawText: string }) | null {
  const r = db
    .prepare(`
      SELECT b.*,
        (SELECT COUNT(*) FROM items i WHERE i.book_id = b.id) AS item_count,
        (SELECT COUNT(*) FROM stories s WHERE s.book_id = b.id) AS story_count
      FROM books b
      WHERE b.id = ?
    `)
    .get(bookId) as Record<string, unknown> | undefined;

  if (!r) return null;
  return {
    id: String(r.id),
    title: String(r.title),
    author: String(r.author),
    fileName: String(r.file_name),
    fileUrl: String(r.file_url),
    pageCount: Number(r.page_count),
    itemCount: Number(r.item_count ?? 0),
    storyCount: Number(r.story_count ?? 0),
    isPreloaded: Boolean(r.is_preloaded),
    extractedSummary: String(r.extracted_summary ?? ''),
    rawText: String(r.raw_text ?? ''),
    createdAt: String(r.created_at),
  };
}

export function saveUploadedBookAndItems(
  book: Omit<PdfBook, 'itemCount' | 'storyCount'> & { rawText: string },
  items: LearningItem[]
) {
  const insertBook = db.prepare(`
    INSERT INTO books (id, title, author, file_name, file_url, page_count, is_preloaded, extracted_summary, raw_text, created_at)
    VALUES (@id, @title, @author, @fileName, @fileUrl, @pageCount, @isPreloaded, @extractedSummary, @rawText, @createdAt)
  `);

  const insertItem = db.prepare(`
    INSERT INTO items (id, book_id, type, category, kurdish, iraqi_arabic, iraqi_phonetic, msa_arabic, notes, is_completed, created_at)
    VALUES (@id, @bookId, @type, @category, @kurdish, @iraqiArabic, @iraqiPhonetic, @msaArabic, @notes, @isCompleted, @createdAt)
  `);

  const tx = db.transaction(() => {
    insertBook.run({
      id: book.id,
      title: book.title,
      author: book.author,
      fileName: book.fileName,
      fileUrl: book.fileUrl,
      pageCount: book.pageCount,
      isPreloaded: book.isPreloaded ? 1 : 0,
      extractedSummary: book.extractedSummary,
      rawText: book.rawText,
      createdAt: book.createdAt,
    });

    for (const it of items) {
      insertItem.run({
        id: it.id,
        bookId: it.bookId,
        type: it.type,
        category: it.category,
        kurdish: it.kurdish,
        iraqiArabic: it.iraqiArabic,
        iraqiPhonetic: it.iraqiPhonetic,
        msaArabic: it.msaArabic,
        notes: it.notes ?? null,
        isCompleted: it.isCompleted ? 1 : 0,
        createdAt: it.createdAt,
      });
    }
  });

  tx();
}

export function addItemsToBook(items: LearningItem[]) {
  const insertItem = db.prepare(`
    INSERT INTO items (id, book_id, type, category, kurdish, iraqi_arabic, iraqi_phonetic, msa_arabic, notes, is_completed, created_at)
    VALUES (@id, @bookId, @type, @category, @kurdish, @iraqiArabic, @iraqiPhonetic, @msaArabic, @notes, @isCompleted, @createdAt)
  `);
  const tx = db.transaction(() => {
    for (const it of items) {
      insertItem.run({
        id: it.id,
        bookId: it.bookId,
        type: it.type,
        category: it.category,
        kurdish: it.kurdish,
        iraqiArabic: it.iraqiArabic,
        iraqiPhonetic: it.iraqiPhonetic,
        msaArabic: it.msaArabic,
        notes: it.notes ?? null,
        isCompleted: it.isCompleted ? 1 : 0,
        createdAt: it.createdAt,
      });
    }
  });
  tx();
}

export function saveStory(story: Story) {
  db.prepare(`
    INSERT INTO stories (id, book_id, title_ku, title_ar, level, category, lines_json, is_completed, created_at)
    VALUES (@id, @bookId, @titleKu, @titleAr, @level, @category, @linesJson, @isCompleted, @createdAt)
  `).run({
    id: story.id,
    bookId: story.bookId,
    titleKu: story.titleKu,
    titleAr: story.titleAr,
    level: story.level,
    category: story.category,
    linesJson: JSON.stringify(story.lines),
    isCompleted: story.isCompleted ? 1 : 0,
    createdAt: story.createdAt,
  });
}

export function deleteBook(bookId: string): boolean {
  const row = db.prepare('SELECT is_preloaded, file_url FROM books WHERE id = ?').get(bookId) as
    | { is_preloaded: number; file_url: string }
    | undefined;
  if (!row) return false;
  if (row.is_preloaded) return false;

  db.prepare('DELETE FROM books WHERE id = ?').run(bookId);
  if (row.file_url.startsWith('/uploads/')) {
    const filePath = path.join(UPLOADS_DIR, path.basename(row.file_url));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  return true;
}

export function toggleItemCompletion(itemId: string, completed: boolean) {
  db.prepare('UPDATE items SET is_completed = ? WHERE id = ?').run(completed ? 1 : 0, itemId);
}

export function toggleStoryCompletion(storyId: string, completed: boolean) {
  db.prepare('UPDATE stories SET is_completed = ? WHERE id = ?').run(completed ? 1 : 0, storyId);
}

export function incrementActivityCounter(key: 'listening_sessions' | 'speaking_sessions') {
  db.prepare(`
    INSERT INTO activity_state (key, value) VALUES (?, 1)
    ON CONFLICT(key) DO UPDATE SET value = value + 1
  `).run(key);
}

export function upsertFlashcardReview(review: FlashcardReview) {
  db.prepare(`
    INSERT INTO flashcards (item_id, ease_factor, interval_days, repetitions, status, next_review_at, last_reviewed_at)
    VALUES (@itemId, @easeFactor, @intervalDays, @repetitions, @status, @nextReviewAt, @lastReviewedAt)
    ON CONFLICT(item_id) DO UPDATE SET
      ease_factor = excluded.ease_factor,
      interval_days = excluded.interval_days,
      repetitions = excluded.repetitions,
      status = excluded.status,
      next_review_at = excluded.next_review_at,
      last_reviewed_at = excluded.last_reviewed_at
  `).run(review);
}

export function saveQuizAttempt(attempt: QuizAttempt) {
  db.prepare(`
    INSERT INTO quiz_attempts (id, book_id, category, score, total, percentage, created_at)
    VALUES (@id, @bookId, @category, @score, @total, @percentage, @createdAt)
  `).run(attempt);
}

export function resetAllProgress() {
  const tx = db.transaction(() => {
    db.prepare('UPDATE items SET is_completed = 0').run();
    db.prepare('UPDATE stories SET is_completed = 0').run();
    db.prepare('DELETE FROM flashcards').run();
    db.prepare('DELETE FROM quiz_attempts').run();
    db.prepare("UPDATE activity_state SET value = 0 WHERE key IN ('listening_sessions', 'speaking_sessions')").run();
  });
  tx();
}
