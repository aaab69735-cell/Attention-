import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProgressSummary,
  calculatePronunciationScore,
  computeNextFlashcardState,
  filterLearningItems,
  generateQuizQuestions,
  normalizeArabicForMatch,
  parseTextLinesToItems,
  scoreQuiz,
} from './learningLogic';
import type { LearningItem, Story } from '../types/learning';

const sampleItems: LearningItem[] = [
  {
    id: '1',
    bookId: 'book-1',
    type: 'sentence',
    category: 'سڵاوەکان',
    kurdish: 'بەیانی باش',
    iraqiArabic: 'صباح الخير',
    iraqiPhonetic: 'صەباح الخیر',
    msaArabic: 'صباح الخير',
    isCompleted: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: '2',
    bookId: 'book-1',
    type: 'sentence',
    category: 'بازاڕ',
    kurdish: 'ئەمە بە چەندە؟',
    iraqiArabic: 'هذا بيش؟',
    iraqiPhonetic: 'هاذە بێش؟',
    msaArabic: 'بكم هذا؟',
    isCompleted: false,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: '3',
    bookId: 'book-1',
    type: 'word',
    category: 'خواردن',
    kurdish: 'ئاو',
    iraqiArabic: 'مي',
    iraqiPhonetic: 'مەی',
    msaArabic: 'ماء',
    isCompleted: false,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: '4',
    bookId: 'book-2',
    type: 'word',
    category: 'خواردن',
    kurdish: 'چا',
    iraqiArabic: 'چاي',
    iraqiPhonetic: 'چای',
    msaArabic: 'شاي',
    isCompleted: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: '5',
    bookId: 'book-1',
    type: 'word',
    category: 'خێزان',
    kurdish: 'باوک',
    iraqiArabic: 'أبو',
    iraqiPhonetic: 'ئەبو',
    msaArabic: 'أب',
    isCompleted: false,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

test('normalizeArabicForMatch strips diacritics and normalizes alef/teh marbuta', () => {
  assert.equal(normalizeArabicForMatch('صَبَاحُ الخَيْرِ!'), 'صباح الخير');
  assert.equal(normalizeArabicForMatch('إلى المدرسة'), 'الي المدرسه');
});

test('calculatePronunciationScore scores exact and partial Arabic speech accurately', () => {
  const exact = calculatePronunciationScore('صباح الخير', 'صباح الخير');
  assert.equal(exact.score, 100);
  assert.equal(exact.matchedWords, 2);

  const empty = calculatePronunciationScore('صباح الخير', '');
  assert.equal(empty.score, 0);

  const partial = calculatePronunciationScore('بكم هذا الكتاب', 'بكم هذا');
  assert.ok(partial.score >= 50 && partial.score < 100);
});

test('filterLearningItems filters by type, book, category, and Kurdish/Arabic search query', () => {
  assert.equal(filterLearningItems(sampleItems, { type: 'word' }).length, 3);
  assert.equal(filterLearningItems(sampleItems, { bookId: 'book-2' }).length, 1);
  assert.equal(filterLearningItems(sampleItems, { query: 'بێش' }).length, 1);
  assert.equal(filterLearningItems(sampleItems, { query: 'بكم' }).length, 1);
  assert.equal(filterLearningItems(sampleItems, { onlyIncomplete: true }).length, 3);
});

test('computeNextFlashcardState schedules intervals for again, medium, and known', () => {
  const now = new Date('2026-05-01T12:00:00Z');
  const firstKnown = computeNextFlashcardState(undefined, '1', 'known', now);
  assert.equal(firstKnown.status, 'known');
  assert.equal(firstKnown.intervalDays, 2);
  assert.equal(firstKnown.repetitions, 1);

  const resetAgain = computeNextFlashcardState(firstKnown, '1', 'again', now);
  assert.equal(resetAgain.status, 'learning');
  assert.equal(resetAgain.intervalDays, 0);
  assert.equal(resetAgain.repetitions, 0);
});

test('generateQuizQuestions and scoreQuiz produce unique options and valid scores', () => {
  const questions = generateQuizQuestions(sampleItems, 4, 'ar_to_ku', 123);
  assert.equal(questions.length, 4);
  for (const q of questions) {
    assert.ok(q.options.includes(q.correctAnswer));
    assert.equal(new Set(q.options).size, q.options.length);
  }

  const answers: Record<string, string> = {};
  questions.forEach((q, idx) => {
    answers[q.id] = idx < 2 ? q.correctAnswer : 'wrong-answer';
  });
  const result = scoreQuiz(questions, answers);
  assert.equal(result.score, 2);
  assert.equal(result.total, 4);
  assert.equal(result.percentage, 50);
});

test('buildProgressSummary aggregates words, sentences, stories, quizzes, and XP', () => {
  const stories: Story[] = [
    {
      id: 's1',
      bookId: 'book-1',
      titleKu: 'لە بازاڕ',
      titleAr: 'في السوق',
      level: 'سەرەتایی',
      category: 'بازاڕ',
      lines: [],
      isCompleted: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];
  const summary = buildProgressSummary(
    sampleItems,
    stories,
    [
      {
        itemId: '1',
        easeFactor: 2.6,
        intervalDays: 2,
        repetitions: 1,
        status: 'known',
        nextReviewAt: '2026-05-03T00:00:00Z',
        lastReviewedAt: '2026-05-01T00:00:00Z',
      },
    ],
    [
      {
        id: 'qa1',
        bookId: 'all',
        category: 'هەموو',
        score: 4,
        total: 5,
        percentage: 80,
        createdAt: '2026-05-01T00:00:00Z',
      },
    ],
    { listeningSessions: 2, speakingSessions: 1, streakDays: 3 }
  );

  assert.equal(summary.totalItems, 5);
  assert.equal(summary.completedItems, 2);
  assert.equal(summary.completedWords, 1);
  assert.equal(summary.completedSentences, 1);
  assert.equal(summary.completedStories, 1);
  assert.equal(summary.averageQuizScore, 80);
  assert.ok(summary.xp > 0);
});

test('parseTextLinesToItems parses 2-column and 3-column Kurdish-Arabic lines', () => {
  const raw = [
    'بەیانی باش | صەباح الخیر | صباح الخير',
    'سوپاس - شكرًا',
    'x',
  ].join('\n');
  const parsed = parseTextLinesToItems(raw, 'تاقیکردنەوە');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].kurdish, 'بەیانی باش');
  assert.equal(parsed[0].msaArabic, 'صباح الخير');
  assert.equal(parsed[1].kurdish, 'سوپاس');
  assert.equal(parsed[1].msaArabic, 'شكرًا');
});
