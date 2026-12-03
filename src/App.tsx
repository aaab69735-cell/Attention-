import { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutShell } from './components/LayoutShell';
import { FlashcardsView } from './components/views/FlashcardsView';
import { HomeView } from './components/views/HomeView';
import { ListeningView } from './components/views/ListeningView';
import { PdfLibraryView } from './components/views/PdfLibraryView';
import { ProgressView } from './components/views/ProgressView';
import { QuizView } from './components/views/QuizView';
import { SentencesView } from './components/views/SentencesView';
import { SpeakingView } from './components/views/SpeakingView';
import { StoriesView } from './components/views/StoriesView';
import { WordsView } from './components/views/WordsView';
import { useSpeechAudio } from './hooks/useSpeechAudio';
import type { BootstrapPayload, FlashcardQuality, NavSection, Story } from './types/learning';
import { buildProgressSummary } from './utils/learningLogic';

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedBookId, setSelectedBookId] = useState<string>('all');

  const speech = useSpeechAudio();

  const fetchBootstrap = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch('/api/bootstrap');
      if (!res.ok) {
        throw new Error('نەتوانرا داتاکان لە سێرڤەر باربکرێن.');
      }
      const payload = (await res.json()) as BootstrapPayload;
      setData(payload);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'هەڵەیەک ڕوویدا لە پەیوەندی بە سێرڤەر.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const progress = useMemo(() => {
    if (!data) {
      return {
        totalItems: 0,
        completedItems: 0,
        totalWords: 0,
        completedWords: 0,
        totalSentences: 0,
        completedSentences: 0,
        totalStories: 0,
        completedStories: 0,
        listeningSessions: 0,
        speakingSessions: 0,
        knownFlashcards: 0,
        quizAttempts: 0,
        averageQuizScore: 0,
        xp: 0,
        streakDays: 1,
        categoryStats: [],
      };
    }
    return buildProgressSummary(
      data.items,
      data.stories,
      data.flashcards,
      data.quizAttempts,
      data.activity
    );
  }, [data]);

  const handleNavigate = (section: NavSection, bookId?: string) => {
    speech.stop();
    if (bookId) {
      setSelectedBookId(bookId);
    }
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleItemComplete = async (itemId: string, completed: boolean) => {
    const res = await fetch('/api/progress/item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, completed }),
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  const handleToggleStoryComplete = async (storyId: string, completed: boolean) => {
    const res = await fetch('/api/progress/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId, completed }),
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  const handleAddItem = async (payload: {
    bookId: string;
    type: 'word' | 'sentence';
    category: string;
    kurdish: string;
    iraqiArabic: string;
    iraqiPhonetic: string;
    msaArabic: string;
  }) => {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  const handleReviewFlashcard = async (itemId: string, quality: FlashcardQuality) => {
    const res = await fetch('/api/flashcards/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, quality }),
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  const handleSubmitQuiz = async (payload: {
    bookId: string;
    category: string;
    score: number;
    total: number;
  }) => {
    const res = await fetch('/api/quizzes/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  const handleRecordActivity = async (kind: 'listening_sessions' | 'speaking_sessions') => {
    const res = await fetch('/api/progress/activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind }),
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  const handleUploadPdf = async (file: File, title: string, author: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    if (author) formData.append('author', author);

    const res = await fetch('/api/pdfs/upload', {
      method: 'POST',
      body: formData,
    });
    const json = (await res.json()) as { error?: string; bootstrap?: BootstrapPayload };
    if (!res.ok || !json.bootstrap) {
      throw new Error(json.error || 'بارکردنی PDF سەرکەوتوو نەبوو.');
    }
    setData(json.bootstrap);
  };

  const handleGenerateFromPdf = async (bookId: string, mode: 'story' | 'lesson'): Promise<Story | null> => {
    const res = await fetch(`/api/pdfs/${encodeURIComponent(bookId)}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    const json = (await res.json()) as {
      error?: string;
      story?: Story;
      bootstrap?: BootstrapPayload;
    };
    if (!res.ok || !json.bootstrap) {
      throw new Error(json.error || 'دروستکردنی ناوەڕۆک سەرکەوتوو نەبوو.');
    }
    setData(json.bootstrap);
    return json.story ?? null;
  };

  const handleDeleteBook = async (bookId: string) => {
    const res = await fetch(`/api/pdfs/${encodeURIComponent(bookId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
      if (selectedBookId === bookId) setSelectedBookId('all');
    }
  };

  const handleResetProgress = async () => {
    const res = await fetch('/api/progress/reset', { method: 'POST' });
    if (res.ok) {
      const json = (await res.json()) as { bootstrap: BootstrapPayload };
      setData(json.bootstrap);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3 max-w-sm w-full">
          <div className="w-8 h-8 border-2 border-[#0D7A5F] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-800">وانە و کتێبەکان ئامادە دەکرێن...</p>
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="bg-white border border-red-200 rounded-2xl p-8 text-center space-y-4 max-w-md w-full">
          <p className="text-base font-bold text-red-700">{loadError ?? 'داتا بارنەکرا'}</p>
          <button
            type="button"
            onClick={fetchBootstrap}
            className="px-5 py-2 rounded-xl bg-[#0D7A5F] text-white text-sm font-semibold"
          >
            دووبارە هەوڵبدەرەوە
          </button>
        </div>
      </div>
    );
  }

  return (
    <LayoutShell activeSection={activeSection} onNavigate={handleNavigate} progress={progress}>
      {activeSection === 'home' && (
        <HomeView
          books={data.books}
          items={data.items}
          progress={progress}
          onNavigate={handleNavigate}
          onSpeak={speech.speak}
          playingKey={speech.playingKey}
        />
      )}

      {activeSection === 'sentences' && (
        <SentencesView
          items={data.items}
          books={data.books}
          selectedBookId={selectedBookId}
          onSelectBookId={setSelectedBookId}
          onToggleComplete={handleToggleItemComplete}
          onAddItem={handleAddItem}
          onSpeak={speech.speak}
          playingKey={speech.playingKey}
        />
      )}

      {activeSection === 'words' && (
        <WordsView
          items={data.items}
          books={data.books}
          selectedBookId={selectedBookId}
          onSelectBookId={setSelectedBookId}
          onToggleComplete={handleToggleItemComplete}
          onAddItem={handleAddItem}
          onSpeak={speech.speak}
          playingKey={speech.playingKey}
        />
      )}

      {activeSection === 'stories' && (
        <StoriesView
          stories={data.stories}
          books={data.books}
          selectedBookId={selectedBookId}
          onToggleStoryComplete={handleToggleStoryComplete}
          onGenerateStoryFromPdf={(bookId) => handleGenerateFromPdf(bookId, 'story')}
          onSpeak={speech.speak}
          onStopSpeech={speech.stop}
          playingKey={speech.playingKey}
        />
      )}

      {activeSection === 'listening' && (
        <ListeningView
          items={data.items}
          books={data.books}
          rate={speech.rate}
          setRate={speech.setRate}
          onSpeak={speech.speak}
          onStopSpeech={speech.stop}
          onRecordListeningSession={() => handleRecordActivity('listening_sessions')}
          playingKey={speech.playingKey}
        />
      )}

      {activeSection === 'speaking' && (
        <SpeakingView
          items={data.items}
          onSpeak={speech.speak}
          onRecordSpeakingSession={() => handleRecordActivity('speaking_sessions')}
          playingKey={speech.playingKey}
        />
      )}

      {activeSection === 'quiz' && (
        <QuizView
          items={data.items}
          books={data.books}
          quizAttempts={data.quizAttempts}
          selectedBookId={selectedBookId}
          onSelectBookId={setSelectedBookId}
          onSubmitQuiz={handleSubmitQuiz}
          onSpeak={speech.speak}
        />
      )}

      {activeSection === 'flashcards' && (
        <FlashcardsView
          items={data.items}
          books={data.books}
          flashcards={data.flashcards}
          selectedBookId={selectedBookId}
          onSelectBookId={setSelectedBookId}
          onReviewCard={handleReviewFlashcard}
          onSpeak={speech.speak}
        />
      )}

      {activeSection === 'progress' && (
        <ProgressView
          progress={progress}
          quizAttempts={data.quizAttempts}
          onResetProgress={handleResetProgress}
        />
      )}

      {activeSection === 'pdfs' && (
        <PdfLibraryView
          books={data.books}
          items={data.items}
          onUploadPdf={handleUploadPdf}
          onGenerateFromPdf={async (bookId, mode) => {
            await handleGenerateFromPdf(bookId, mode);
          }}
          onDeleteBook={handleDeleteBook}
          onOpenSectionWithBook={(section, bookId) => handleNavigate(section, bookId)}
          onSpeak={speech.speak}
        />
      )}
    </LayoutShell>
  );
}
