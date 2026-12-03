import type {
  ActivityCounters,
  FlashcardQuality,
  FlashcardReview,
  ItemType,
  LearningItem,
  ProgressSummary,
  QuizAttempt,
  QuizDirection,
  QuizQuestion,
  Story,
} from '../types/learning';

export function normalizeArabicForMatch(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/گ/g, 'ك')
    .replace(/چ/g, 'ج')
    .replace(/[؟?!.,،؛:()«»"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function calculatePronunciationScore(
  targetText: string,
  spokenText: string
): {
  score: number;
  matchedWords: number;
  totalWords: number;
  feedbackKu: string;
} {
  const normTarget = normalizeArabicForMatch(targetText);
  const normSpoken = normalizeArabicForMatch(spokenText);

  if (!normTarget) {
    return {
      score: 0,
      matchedWords: 0,
      totalWords: 0,
      feedbackKu: 'تکایە سەرەتا ڕستەیەک هەڵبژێرە.',
    };
  }

  if (!normSpoken) {
    return {
      score: 0,
      matchedWords: 0,
      totalWords: normTarget.split(' ').length,
      feedbackKu: 'هیچ دەنگێک تۆمار نەکرا. تکایە دووبارە بە ڕوونی بیڵێرەوە.',
    };
  }

  const targetWords = normTarget.split(' ').filter(Boolean);
  const spokenWords = normSpoken.split(' ').filter(Boolean);

  let matchedWords = 0;
  for (const tw of targetWords) {
    const found = spokenWords.some((sw) => {
      if (sw === tw) return true;
      const dist = levenshteinDistance(tw, sw);
      return tw.length >= 3 && dist <= 1;
    });
    if (found) matchedWords += 1;
  }

  const wordRatio = matchedWords / targetWords.length;
  const maxLen = Math.max(normTarget.length, normSpoken.length);
  const charSimilarity = maxLen > 0 ? 1 - levenshteinDistance(normTarget, normSpoken) / maxLen : 0;
  const rawScore = Math.round((wordRatio * 0.65 + Math.max(0, charSimilarity) * 0.35) * 100);
  const score = Math.max(0, Math.min(100, rawScore));

  let feedbackKu = 'هەوڵێکی باشە، جارێکی تر گوێ لە دەنگەکە بگرە و دووبارەی بکەرەوە.';
  if (score >= 85) {
    feedbackKu = 'زۆر نایابە! گۆکردنەکەت زۆر ڕوون و دروست بوو.';
  } else if (score >= 60) {
    feedbackKu = 'باشە! زۆربەی وشەکانت بە دروستی خوێندەوە، کەمێک لەسەر تەواوی ڕستەکە ڕاهێنان بکە.';
  }

  return {
    score,
    matchedWords,
    totalWords: targetWords.length,
    feedbackKu,
  };
}

export interface ItemFilterOptions {
  type?: ItemType | 'all';
  bookId?: string | 'all';
  category?: string | 'all';
  query?: string;
  onlyIncomplete?: boolean;
}

export function filterLearningItems(
  items: LearningItem[],
  options: ItemFilterOptions
): LearningItem[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const normQ = q ? normalizeArabicForMatch(q) : '';

  return items.filter((item) => {
    if (options.type && options.type !== 'all' && item.type !== options.type) return false;
    if (options.bookId && options.bookId !== 'all' && item.bookId !== options.bookId) return false;
    if (options.category && options.category !== 'all' && item.category !== options.category) return false;
    if (options.onlyIncomplete && item.isCompleted) return false;

    if (!q) return true;
    const haystacks = [
      item.kurdish.toLowerCase(),
      item.iraqiPhonetic.toLowerCase(),
      item.category.toLowerCase(),
      normalizeArabicForMatch(item.msaArabic),
      normalizeArabicForMatch(item.iraqiArabic),
    ];
    return haystacks.some((h) => h.includes(q) || (normQ.length > 0 && h.includes(normQ)));
  });
}

export function computeNextFlashcardState(
  current: FlashcardReview | undefined,
  itemId: string,
  quality: FlashcardQuality,
  now: Date = new Date()
): FlashcardReview {
  const prevEase = current?.easeFactor ?? 2.5;
  const prevInterval = current?.intervalDays ?? 0;
  const prevReps = current?.repetitions ?? 0;

  let easeFactor = prevEase;
  let intervalDays = 1;
  let repetitions = prevReps;
  let status: FlashcardReview['status'] = 'learning';

  if (quality === 'again') {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, Number((prevEase - 0.2).toFixed(2)));
    status = 'learning';
  } else if (quality === 'medium') {
    repetitions = prevReps + 1;
    intervalDays = prevReps === 0 ? 1 : Math.max(2, Math.round(prevInterval * 1.4));
    easeFactor = prevEase;
    status = repetitions >= 2 ? 'known' : 'learning';
  } else {
    repetitions = prevReps + 1;
    if (prevReps === 0) {
      intervalDays = 2;
    } else if (prevReps === 1) {
      intervalDays = 5;
    } else {
      intervalDays = Math.round(prevInterval * prevEase);
    }
    easeFactor = Math.min(3.0, Number((prevEase + 0.1).toFixed(2)));
    status = 'known';
  }

  const nextDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    itemId,
    easeFactor,
    intervalDays,
    repetitions,
    status,
    nextReviewAt: nextDate.toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

function deterministicShuffle<T>(arr: T[], seedInput?: number): T[] {
  const copy = [...arr];
  let seed = seedInput ?? Date.now();
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateQuizQuestions(
  pool: LearningItem[],
  count: number,
  direction: QuizDirection = 'mixed',
  seed?: number
): QuizQuestion[] {
  if (pool.length === 0) return [];
  const shuffledPool = deterministicShuffle(pool, seed);
  const selected = shuffledPool.slice(0, Math.min(count, shuffledPool.length));

  const directions: Exclude<QuizDirection, 'mixed'>[] = ['ar_to_ku', 'ku_to_ar', 'iq_to_ku'];

  return selected.map((item, idx) => {
    const dir: Exclude<QuizDirection, 'mixed'> =
      direction === 'mixed' ? directions[idx % directions.length] : direction;

    const isTargetKurdish = dir === 'ar_to_ku' || dir === 'iq_to_ku';
    const correctAnswer = isTargetKurdish ? item.kurdish : item.msaArabic;

    const distractorCandidates = deterministicShuffle(
      pool.filter((other) => other.id !== item.id),
      (seed ?? 42) + idx + 7
    )
      .map((other) => (isTargetKurdish ? other.kurdish : other.msaArabic))
      .filter((text) => text && text !== correctAnswer);

    const uniqueDistractors: string[] = [];
    for (const candidate of distractorCandidates) {
      if (!uniqueDistractors.includes(candidate)) {
        uniqueDistractors.push(candidate);
      }
      if (uniqueDistractors.length === 3) break;
    }

    const options = deterministicShuffle([correctAnswer, ...uniqueDistractors], (seed ?? 99) + idx * 13);

    let prompt = item.msaArabic;
    let subPrompt = `جڵفەی عێراقی: ${item.iraqiArabic} (${item.iraqiPhonetic})`;
    if (dir === 'ku_to_ar') {
      prompt = item.kurdish;
      subPrompt = `بۆ عەرەبی قەواعدی وەریبگێڕە · بەش: ${item.category}`;
    } else if (dir === 'iq_to_ku') {
      prompt = item.iraqiArabic;
      subPrompt = `خوێندنەوە: ${item.iraqiPhonetic} · واتا کوردییەکەی هەڵبژێرە`;
    }

    return {
      id: `q-${item.id}-${idx}`,
      itemId: item.id,
      prompt,
      subPrompt,
      audioText: dir === 'iq_to_ku' ? item.iraqiArabic : item.msaArabic,
      options,
      correctAnswer,
      explanationKu: `${item.kurdish} — قەواعدی: ${item.msaArabic} · جڵفەی عێراقی: ${item.iraqiArabic} (${item.iraqiPhonetic})`,
      direction: dir,
    };
  });
}

export function scoreQuiz(
  questions: QuizQuestion[],
  answers: Record<string, string>
): {
  score: number;
  total: number;
  percentage: number;
  details: Array<{ questionId: string; isCorrect: boolean; selected: string; correct: string }>;
} {
  const details = questions.map((q) => {
    const selected = answers[q.id] ?? '';
    return {
      questionId: q.id,
      isCorrect: selected === q.correctAnswer,
      selected,
      correct: q.correctAnswer,
    };
  });
  const score = details.filter((d) => d.isCorrect).length;
  const total = questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  return { score, total, percentage, details };
}

export function buildProgressSummary(
  items: LearningItem[],
  stories: Story[],
  flashcards: FlashcardReview[],
  quizAttempts: QuizAttempt[],
  activity: ActivityCounters
): ProgressSummary {
  const totalWords = items.filter((i) => i.type === 'word').length;
  const completedWords = items.filter((i) => i.type === 'word' && i.isCompleted).length;
  const totalSentences = items.filter((i) => i.type === 'sentence').length;
  const completedSentences = items.filter((i) => i.type === 'sentence' && i.isCompleted).length;
  const completedItems = completedWords + completedSentences;
  const completedStories = stories.filter((s) => s.isCompleted).length;
  const knownFlashcards = flashcards.filter((f) => f.status === 'known').length;

  const avgQuiz =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((sum, a) => sum + a.percentage, 0) / quizAttempts.length)
      : 0;

  const categoryMap = new Map<string, { total: number; completed: number }>();
  for (const item of items) {
    const entry = categoryMap.get(item.category) ?? { total: 0, completed: 0 };
    entry.total += 1;
    if (item.isCompleted) entry.completed += 1;
    categoryMap.set(item.category, entry);
  }

  const categoryStats = Array.from(categoryMap.entries()).map(([category, counts]) => ({
    category,
    total: counts.total,
    completed: counts.completed,
    percentage: counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0,
  }));

  const xp =
    completedItems * 15 +
    completedStories * 30 +
    knownFlashcards * 10 +
    activity.listeningSessions * 10 +
    activity.speakingSessions * 15 +
    quizAttempts.reduce((acc, q) => acc + q.score * 10, 0);

  return {
    totalItems: items.length,
    completedItems,
    totalWords,
    completedWords,
    totalSentences,
    completedSentences,
    totalStories: stories.length,
    completedStories,
    listeningSessions: activity.listeningSessions,
    speakingSessions: activity.speakingSessions,
    knownFlashcards,
    quizAttempts: quizAttempts.length,
    averageQuizScore: avgQuiz,
    xp,
    streakDays: activity.streakDays,
    categoryStats,
  };
}

export interface ParsedPdfCandidate {
  type: ItemType;
  category: string;
  kurdish: string;
  iraqiArabic: string;
  iraqiPhonetic: string;
  msaArabic: string;
}

export function parseTextLinesToItems(
  rawText: string,
  defaultCategory = 'وانەی PDF'
): ParsedPdfCandidate[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4);

  const results: ParsedPdfCandidate[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    // Support pipe, tab, dash, or slash delimited lines: "kurdish | iraqi | msa" or "arabic - kurdish"
    const parts = line
      .split(/\s*[|\t—–-]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length >= 3) {
      const [col1, col2, col3] = parts;
      const key = `${col1}::${col3}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const wordCount = col3.split(/\s+/).length;
      results.push({
        type: wordCount >= 3 ? 'sentence' : 'word',
        category: defaultCategory,
        kurdish: col1,
        iraqiArabic: col2,
        iraqiPhonetic: col2,
        msaArabic: col3,
      });
    } else if (parts.length === 2) {
      const [first, second] = parts;
      const firstIsKurdish = /[ێۆڵڕڤژگچپ]/.test(first);
      const kurdish = firstIsKurdish ? first : second;
      const arabic = firstIsKurdish ? second : first;
      const key = `${kurdish}::${arabic}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const wordCount = arabic.split(/\s+/).length;
      results.push({
        type: wordCount >= 3 ? 'sentence' : 'word',
        category: defaultCategory,
        kurdish,
        iraqiArabic: arabic,
        iraqiPhonetic: arabic,
        msaArabic: arabic,
      });
    }
  }

  return results;
}
