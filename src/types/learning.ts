export type NavSection =
  | 'home'
  | 'sentences'
  | 'words'
  | 'stories'
  | 'listening'
  | 'speaking'
  | 'quiz'
  | 'flashcards'
  | 'progress'
  | 'pdfs';

export type ItemType = 'word' | 'sentence';

export interface PdfBook {
  id: string;
  title: string;
  author: string;
  fileName: string;
  fileUrl: string;
  pageCount: number;
  itemCount: number;
  storyCount: number;
  isPreloaded: boolean;
  extractedSummary: string;
  createdAt: string;
}

export interface LearningItem {
  id: string;
  bookId: string;
  type: ItemType;
  category: string;
  kurdish: string;
  iraqiArabic: string;
  iraqiPhonetic: string;
  msaArabic: string;
  notes?: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface StoryLine {
  id: string;
  arabicMsa: string;
  arabicIraqi: string;
  iraqiPhonetic: string;
  kurdish: string;
}

export interface Story {
  id: string;
  bookId: string;
  titleKu: string;
  titleAr: string;
  level: 'سەرەتایی' | 'ناوەندی' | 'پێشکەوتوو';
  category: string;
  lines: StoryLine[];
  isCompleted: boolean;
  createdAt: string;
}

export type FlashcardQuality = 'again' | 'medium' | 'known';

export interface FlashcardReview {
  itemId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  status: 'new' | 'learning' | 'known';
  nextReviewAt: string;
  lastReviewedAt: string;
}

export type QuizDirection = 'ar_to_ku' | 'ku_to_ar' | 'iq_to_ku' | 'mixed';

export interface QuizQuestion {
  id: string;
  itemId: string;
  prompt: string;
  subPrompt?: string;
  audioText: string;
  options: string[];
  correctAnswer: string;
  explanationKu: string;
  direction: Exclude<QuizDirection, 'mixed'>;
}

export interface QuizAttempt {
  id: string;
  bookId: string;
  category: string;
  score: number;
  total: number;
  percentage: number;
  createdAt: string;
}

export interface CategoryProgress {
  category: string;
  total: number;
  completed: number;
  percentage: number;
}

export interface ActivityCounters {
  listeningSessions: number;
  speakingSessions: number;
  streakDays: number;
}

export interface ProgressSummary {
  totalItems: number;
  completedItems: number;
  totalWords: number;
  completedWords: number;
  totalSentences: number;
  completedSentences: number;
  totalStories: number;
  completedStories: number;
  listeningSessions: number;
  speakingSessions: number;
  knownFlashcards: number;
  quizAttempts: number;
  averageQuizScore: number;
  xp: number;
  streakDays: number;
  categoryStats: CategoryProgress[];
}

export interface BootstrapPayload {
  books: PdfBook[];
  items: LearningItem[];
  stories: Story[];
  flashcards: FlashcardReview[];
  quizAttempts: QuizAttempt[];
  activity: ActivityCounters;
}
