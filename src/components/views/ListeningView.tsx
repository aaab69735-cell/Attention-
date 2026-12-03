import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Headphones, Pause, Play, RotateCcw, SkipForward, Volume2 } from 'lucide-react';
import type { LearningItem, PdfBook } from '../../types/learning';
import { generateQuizQuestions } from '../../utils/learningLogic';

interface ListeningViewProps {
  items: LearningItem[];
  books: PdfBook[];
  rate: number;
  setRate: (r: number) => void;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => Promise<void> | void;
  onStopSpeech: () => void;
  onRecordListeningSession: () => Promise<void>;
  playingKey: string | null;
}

export const ListeningView: React.FC<ListeningViewProps> = ({
  items,
  books,
  rate,
  setRate,
  onSpeak,
  onStopSpeech,
  onRecordListeningSession,
  playingKey,
}) => {
  const [mode, setMode] = useState<'playlist' | 'challenge'>('playlist');
  const [bookId, setBookId] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const autoPlayingRef = useRef(false);

  // Listening challenge state
  const [challengeSeed, setChallengeSeed] = useState(11);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [challengeScore, setChallengeScore] = useState(0);
  const [challengeFinished, setChallengeFinished] = useState(false);

  const pool = useMemo(() => {
    const filtered = items.filter((i) => (bookId === 'all' ? true : i.bookId === bookId));
    return filtered.length > 0 ? filtered : items;
  }, [items, bookId]);

  const currentItem = pool[currentIndex % Math.max(1, pool.length)] ?? null;

  const challengeQuestions = useMemo(
    () => generateQuizQuestions(pool, 6, 'ar_to_ku', challengeSeed),
    [pool, challengeSeed]
  );

  useEffect(() => {
    return () => {
      autoPlayingRef.current = false;
    };
  }, []);

  const toggleAutoPlay = async () => {
    if (autoPlaying) {
      autoPlayingRef.current = false;
      setAutoPlaying(false);
      onStopSpeech();
      return;
    }

    autoPlayingRef.current = true;
    setAutoPlaying(true);
    let idx = currentIndex;
    let playedCount = 0;

    while (autoPlayingRef.current && pool.length > 0) {
      const item = pool[idx % pool.length];
      setCurrentIndex(idx % pool.length);
      await onSpeak(item.msaArabic, 'ar', `listen-ar-${item.id}`);
      if (!autoPlayingRef.current) break;
      await onSpeak(item.kurdish, 'ckb', `listen-ku-${item.id}`);
      playedCount += 1;
      if (playedCount === 2) {
        onRecordListeningSession().catch(() => {});
      }
      idx += 1;
    }

    autoPlayingRef.current = false;
    setAutoPlaying(false);
  };

  const activeQ = challengeQuestions[challengeIdx] ?? null;

  const handleSelectChallenge = (opt: string) => {
    if (!activeQ || selectedOption !== null) return;
    setSelectedOption(opt);
    if (opt === activeQ.correctAnswer) {
      setChallengeScore((s) => s + 1);
    }
  };

  const handleNextChallenge = async () => {
    if (challengeIdx + 1 >= challengeQuestions.length) {
      setChallengeFinished(true);
      await onRecordListeningSession();
    } else {
      setChallengeIdx((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const restartChallenge = () => {
    setChallengeSeed((s) => s + 17);
    setChallengeIdx(0);
    setSelectedOption(null);
    setChallengeScore(0);
    setChallengeFinished(false);
  };

  return (
    <div className="space-y-6">
      {/* Mode & Speed Control Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              autoPlayingRef.current = false;
              setAutoPlaying(false);
              onStopSpeech();
              setMode('playlist');
            }}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'playlist' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            گوێگرتنی بەردەوام
          </button>
          <button
            type="button"
            onClick={() => {
              autoPlayingRef.current = false;
              setAutoPlaying(false);
              onStopSpeech();
              setMode('challenge');
            }}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              mode === 'challenge' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            تاقیکردنەوەی گوێگرتن
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={bookId}
            onChange={(e) => {
              setBookId(e.target.value);
              setCurrentIndex(0);
            }}
            aria-label="هەڵبژاردنی سەرچاوەی گوێگرتن"
            className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option value="all">هەموو کتێبەکان</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <span className="text-xs text-slate-500 px-2">خێرایی:</span>
            {[0.75, 1, 1.25].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRate(r)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold transition-colors ${
                  rate === r ? 'bg-white text-[#0D7A5F] shadow-sm' : 'text-slate-600'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>
      </section>

      {mode === 'playlist' && currentItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Active Player Card */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-[#0D7A5F]" />
                <span>{currentItem.category}</span>
              </span>
              <span className="font-mono-num">
                {(currentIndex % pool.length) + 1} / {pool.length}
              </span>
            </div>

            <div className="space-y-4 py-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">عەرەبی قەواعدی</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 arabic-text leading-relaxed">
                  {currentItem.msaArabic}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs text-[#B45309] mb-1">جڵفەی عێراقی</p>
                <p className="text-xl font-semibold text-slate-800 arabic-text">
                  {currentItem.iraqiArabic}
                </p>
                <p className="text-xs text-slate-500 mt-1">خوێندنەوە: {currentItem.iraqiPhonetic}</p>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-500 mb-1">وەرگێڕانی کوردی</p>
                <p className="text-lg font-bold text-[#0D7A5F]">{currentItem.kurdish}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={toggleAutoPlay}
                className="px-5 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                {autoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{autoPlaying ? 'وەستانی خوێندنەوەی خۆکار' : 'خوێندنەوەی بەردەوام'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSpeak(currentItem.msaArabic, 'ar', `listen-single-ar-${currentItem.id}`);
                  onRecordListeningSession().catch(() => {});
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4 text-[#0D7A5F]" />
                <span>{playingKey === `listen-single-ar-${currentItem.id}` ? 'دەنگ...' : 'عەرەبی'}</span>
              </button>

              <button
                type="button"
                onClick={() => onSpeak(currentItem.kurdish, 'ckb', `listen-single-ku-${currentItem.id}`)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4 text-[#B45309]" />
                <span>کوردی</span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentIndex((i) => (i + 1) % pool.length)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap mr-auto"
              >
                <span>دواتر</span>
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* Playlist Queue */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 max-h-[520px] overflow-y-auto divide-y divide-slate-100">
            <h3 className="text-sm font-bold text-slate-900 pb-3 px-1">لیستی گوێگرتن</h3>
            {pool.slice(0, 30).map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  onSpeak(item.msaArabic, 'ar', `listen-single-ar-${item.id}`);
                }}
                className={`w-full text-right py-3 px-2.5 rounded-xl transition-colors flex flex-col gap-1 ${
                  currentItem.id === item.id ? 'bg-[#0D7A5F]/10' : 'hover:bg-slate-50'
                }`}
              >
                <span className="text-sm font-semibold text-slate-900 arabic-text">{item.msaArabic}</span>
                <span className="text-xs text-[#0D7A5F]">{item.kurdish}</span>
              </button>
            ))}
          </aside>
        </div>
      )}

      {mode === 'challenge' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
          {challengeFinished ? (
            <div className="text-center space-y-4 py-4">
              <CheckCircle2 className="w-12 h-12 text-[#0D7A5F] mx-auto" />
              <h3 className="text-xl font-bold text-slate-900 font-display">
                تاقیکردنەوەی گوێگرتن تەواوبوو
              </h3>
              <p className="text-base text-slate-700 font-mono-num">
                ئەنجامەکەت: {challengeScore} لە {challengeQuestions.length}
              </p>
              <button
                type="button"
                onClick={restartChallenge}
                className="px-5 py-2.5 rounded-xl bg-[#0D7A5F] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>دەستپێکردنەوە</span>
              </button>
            </div>
          ) : activeQ ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>گوێ لە دەنگەکە بگرە و واتا کوردییەکەی هەڵبژێرە</span>
                <span className="font-mono-num">
                  پرسیاری {challengeIdx + 1} / {challengeQuestions.length}
                </span>
              </div>

              <div className="py-4 flex flex-col items-center gap-3 bg-slate-50 rounded-2xl border border-slate-200 p-6">
                <button
                  type="button"
                  onClick={() => onSpeak(activeQ.audioText, 'ar', `chal-${activeQ.id}`)}
                  className="px-6 py-3 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <Volume2 className="w-5 h-5" />
                  <span>لێدانی دەنگی عەرەبی</span>
                </button>
                {selectedOption !== null && (
                  <p className="text-base font-bold text-slate-900 arabic-text mt-2">
                    {activeQ.prompt}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {activeQ.options.map((opt) => {
                  const isChosen = selectedOption === opt;
                  const isRight = opt === activeQ.correctAnswer;
                  let style = 'bg-white border-slate-200 hover:border-[#0D7A5F] text-slate-800';
                  if (selectedOption !== null) {
                    if (isRight) style = 'bg-emerald-50 border-[#0D7A5F] text-[#0D7A5F] font-semibold';
                    else if (isChosen) style = 'bg-red-50 border-red-400 text-red-700';
                    else style = 'bg-slate-50 border-slate-200 text-slate-400';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleSelectChallenge(opt)}
                      className={`w-full text-right px-4 py-3.5 rounded-xl border text-sm transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <p className="text-xs text-slate-600">{activeQ.explanationKu}</p>
                  <button
                    type="button"
                    onClick={handleNextChallenge}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {challengeIdx + 1 >= challengeQuestions.length ? 'بینینی ئەنجام' : 'پرسیاری دواتر'}
                  </button>
                </div>
              )}
            </>
          ) : null}
        </section>
      )}
    </div>
  );
};
