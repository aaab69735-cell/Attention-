import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Loader2, Play, Sparkles, Square, Volume2 } from 'lucide-react';
import type { PdfBook, Story } from '../../types/learning';

interface StoriesViewProps {
  stories: Story[];
  books: PdfBook[];
  selectedBookId: string;
  onToggleStoryComplete: (storyId: string, completed: boolean) => Promise<void>;
  onGenerateStoryFromPdf: (bookId: string) => Promise<Story | null>;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => Promise<void> | void;
  onStopSpeech: () => void;
  playingKey: string | null;
}

export const StoriesView: React.FC<StoriesViewProps> = ({
  stories,
  books,
  selectedBookId,
  onToggleStoryComplete,
  onGenerateStoryFromPdf,
  onSpeak,
  onStopSpeech,
  playingKey,
}) => {
  const [activeStoryId, setActiveStoryId] = useState<string>(stories[0]?.id ?? '');
  const [targetPdfId, setTargetPdfId] = useState<string>(
    selectedBookId !== 'all' ? selectedBookId : books[0]?.id ?? ''
  );
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const playingAllRef = useRef(false);

  useEffect(() => {
    if (!stories.some((s) => s.id === activeStoryId) && stories.length > 0) {
      setActiveStoryId(stories[0].id);
    }
  }, [stories, activeStoryId]);

  useEffect(() => {
    if (!targetPdfId && books.length > 0) {
      setTargetPdfId(books[0].id);
    }
  }, [books, targetPdfId]);

  useEffect(() => {
    return () => {
      playingAllRef.current = false;
    };
  }, []);

  const activeStory = stories.find((s) => s.id === activeStoryId) ?? stories[0] ?? null;

  const handleGenerate = async () => {
    if (!targetPdfId) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const created = await onGenerateStoryFromPdf(targetPdfId);
      if (created) {
        setActiveStoryId(created.id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'هەڵە لە دروستکردنی چیرۆک ڕوویدا.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePlayWholeStory = async () => {
    if (!activeStory) return;
    if (playingAll) {
      playingAllRef.current = false;
      setPlayingAll(false);
      onStopSpeech();
      return;
    }

    playingAllRef.current = true;
    setPlayingAll(true);
    for (const line of activeStory.lines) {
      if (!playingAllRef.current) break;
      await onSpeak(line.arabicMsa, 'ar', `story-ar-${line.id}`);
      if (!playingAllRef.current) break;
      await onSpeak(line.kurdish, 'ckb', `story-ku-${line.id}`);
    }
    playingAllRef.current = false;
    setPlayingAll(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Story Generator Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 font-display">
            چیرۆک و گفتوگۆ دووزمانەکان
          </h2>
          <p className="text-xs text-slate-500">
            لە هەموو دێڕێکدا عەرەبی قەواعدی، جڵفەی عێراقی و وەرگێڕانی کوردی لە ژێریەوە پیشان دەدرێت.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={targetPdfId}
            onChange={(e) => setTargetPdfId(e.target.value)}
            aria-label="هەڵبژاردنی کتێب بۆ دروستکردنی چیرۆک"
            className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={generating || !targetPdfId}
            onClick={handleGenerate}
            className="px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? 'چیرۆک دروست دەکرێت...' : 'دروستکردنی چیرۆک لە PDF'}</span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm">
          {errorMsg}
        </div>
      )}

      {/* Stories Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Story List */}
        <aside className="lg:col-span-4 space-y-3">
          {stories.map((story) => {
            const isSelected = activeStory?.id === story.id;
            const sourceBook = books.find((b) => b.id === story.bookId);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => {
                  playingAllRef.current = false;
                  setPlayingAll(false);
                  onStopSpeech();
                  setActiveStoryId(story.id);
                }}
                className={`w-full text-right p-4 rounded-2xl border transition-colors flex flex-col gap-2 ${
                  isSelected
                    ? 'bg-white border-[#0D7A5F] ring-1 ring-[#0D7A5F]'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{story.level} · {story.category}</span>
                  {story.isCompleted && (
                    <span className="text-[#0D7A5F] font-semibold">تەواوکراو</span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 font-display">
                  {story.titleKu}
                </h3>
                <p className="text-xs text-slate-600 arabic-text">{story.titleAr}</p>
                {sourceBook && (
                  <p className="text-[11px] text-slate-400 truncate">سەرچاوە: {sourceBook.title}</p>
                )}
              </button>
            );
          })}
        </aside>

        {/* Story Reader */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
          {activeStory ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <BookOpen className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>{activeStory.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>ئاستی {activeStory.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activeStory.lines.length} دێڕ</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 font-display">
                    {activeStory.titleKu}
                  </h3>
                  <p className="text-base text-slate-600 arabic-text">{activeStory.titleAr}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePlayWholeStory}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {playingAll ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{playingAll ? 'وەستانی خوێندنەوە' : 'خوێندنەوەی تەواوی چیرۆک'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleStoryComplete(activeStory.id, !activeStory.isCompleted)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      activeStory.isCompleted
                        ? 'bg-[#0D7A5F] text-white'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{activeStory.isCompleted ? 'تەواوکراو' : 'تەواوکردنی چیرۆک'}</span>
                  </button>
                </div>
              </div>

              {/* Lines — Arabic + Iraqi + Kurdish directly underneath */}
              <div className="divide-y divide-slate-100">
                {activeStory.lines.map((line, index) => (
                  <div key={line.id} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono-num text-slate-400">
                        دێڕی {index + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSpeak(line.arabicMsa, 'ar', `story-ar-${line.id}`)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#0D7A5F]" />
                          <span>{playingKey === `story-ar-${line.id}` ? 'دەنگ...' : 'قەواعدی'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSpeak(line.arabicIraqi, 'ar', `story-iq-${line.id}`)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#B45309]" />
                          <span>{playingKey === `story-iq-${line.id}` ? 'دەنگ...' : 'عێراقی'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSpeak(line.kurdish, 'ckb', `story-ku-${line.id}`)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-slate-600" />
                          <span>{playingKey === `story-ku-${line.id}` ? 'دەنگ...' : 'کوردی'}</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-lg sm:text-xl font-bold text-slate-900 arabic-text leading-relaxed">
                      {line.arabicMsa}
                    </p>
                    <p className="text-sm sm:text-base font-medium text-[#B45309] arabic-text">
                      جڵفەی عێراقی: {line.arabicIraqi} ({line.iraqiPhonetic})
                    </p>
                    <p className="text-sm sm:text-base font-semibold text-[#0D7A5F] leading-relaxed">
                      {line.kurdish}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-slate-500 text-sm">هیچ چیرۆکێک بەردەست نییە.</p>
          )}
        </section>
      </div>
    </div>
  );
};
