import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Volume2 } from 'lucide-react';
import type { FlashcardQuality, FlashcardReview, LearningItem, PdfBook } from '../../types/learning';

interface FlashcardsViewProps {
  items: LearningItem[];
  books: PdfBook[];
  flashcards: FlashcardReview[];
  selectedBookId: string;
  onSelectBookId: (bookId: string) => void;
  onReviewCard: (itemId: string, quality: FlashcardQuality) => Promise<void>;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  items,
  books,
  flashcards,
  selectedBookId,
  onSelectBookId,
  onReviewCard,
  onSpeak,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'learning' | 'known'>('all');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const reviewMap = useMemo(() => new Map(flashcards.map((f) => [f.itemId, f])), [flashcards]);

  const deck = useMemo(() => {
    return items.filter((item) => {
      if (selectedBookId !== 'all' && item.bookId !== selectedBookId) return false;
      const rev = reviewMap.get(item.id);
      if (filterMode === 'learning') return !rev || rev.status !== 'known';
      if (filterMode === 'known') return rev?.status === 'known';
      return true;
    });
  }, [items, selectedBookId, filterMode, reviewMap]);

  const safeIndex = deck.length > 0 ? cardIndex % deck.length : 0;
  const activeCard = deck[safeIndex] ?? null;
  const activeReview = activeCard ? reviewMap.get(activeCard.id) : undefined;

  const handleRate = async (quality: FlashcardQuality) => {
    if (!activeCard || submitting) return;
    setSubmitting(true);
    try {
      await onReviewCard(activeCard.id, quality);
      setFlipped(false);
      setCardIndex((i) => i + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Controls */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-slate-100 rounded-xl w-fit">
          {(
            [
              { id: 'all', label: 'هەموو کارتەکان' },
              { id: 'learning', label: 'پێداچوونەوە' },
              { id: 'known', label: 'لەبەرکراو' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilterMode(tab.id);
                setCardIndex(0);
                setFlipped(false);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filterMode === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={selectedBookId}
          onChange={(e) => {
            onSelectBookId(e.target.value);
            setCardIndex(0);
            setFlipped(false);
          }}
          aria-label="فلتەری کتێب بۆ کارتەکان"
          className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        >
          <option value="all">هەموو کتێبەکان</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
      </section>

      {!activeCard ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-bold text-slate-900">هیچ کارتێک لەم بەشەدا نییە</p>
          <p className="text-sm text-slate-500">فلتەرەکە بگۆڕە بۆ بینینی کارتەکانی تر.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>
              {activeCard.category} ·{' '}
              {activeReview?.status === 'known' ? 'لەبەرکراو' : 'لە خوێندندایە'}
            </span>
            <span className="font-mono-num">
              کارتی {safeIndex + 1} لە {deck.length}
            </span>
          </div>

          {/* Flip Card */}
          <div className="perspective-1000">
            <div
              className={`relative w-full min-h-[300px] transition-transform duration-300 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front: Arabic */}
              <div className="absolute inset-0 backface-hidden bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">ڕووی پێشەوە · عەرەبی</span>
                  <button
                    type="button"
                    onClick={() => onSpeak(activeCard.msaArabic, 'ar', `fc-ar-${activeCard.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>گوێبگرە</span>
                  </button>
                </div>

                <div className="text-center space-y-3 my-auto">
                  <p className="text-2xl sm:text-3xl font-bold text-slate-900 arabic-text">
                    {activeCard.msaArabic}
                  </p>
                  <p className="text-lg font-semibold text-[#B45309] arabic-text">
                    عێراقی: {activeCard.iraqiArabic}
                  </p>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <RotateCw className="w-4 h-4" />
                    <span>پیشاندانی وەرگێڕانی کوردی</span>
                  </button>
                </div>
              </div>

              {/* Back: Kurdish + Phonetic + Arabic Reference */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white border border-[#0D7A5F] rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#0D7A5F] font-semibold">واتای کوردیی سۆرانی</span>
                  <button
                    type="button"
                    onClick={() => onSpeak(activeCard.kurdish, 'ckb', `fc-ku-${activeCard.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>دەنگی کوردی</span>
                  </button>
                </div>

                <div className="text-center space-y-3 my-auto">
                  <p className="text-2xl sm:text-3xl font-bold text-[#0D7A5F]">{activeCard.kurdish}</p>
                  <p className="text-sm text-slate-600">
                    خوێندنەوەی عێراقی: {activeCard.iraqiPhonetic}
                  </p>
                  <p className="text-sm text-slate-500 arabic-text">
                    {activeCard.msaArabic} · {activeCard.iraqiArabic}
                  </p>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setFlipped(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>گەڕانەوە بۆ پێشەوە</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Spaced Repetition Rating Buttons */}
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleRate('again')}
              className="py-3 px-4 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-700 text-xs sm:text-sm font-semibold transition-colors"
            >
              قورسە / دووبارە
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleRate('medium')}
              className="py-3 px-4 rounded-xl bg-white border border-amber-200 hover:bg-amber-50 text-[#B45309] text-xs sm:text-sm font-semibold transition-colors"
            >
              باشە / ناوەند
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleRate('known')}
              className="py-3 px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              دەیزانم / ئاسانە
            </button>
          </div>

          {/* Manual Navigation */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((i) => (i - 1 + deck.length) % deck.length);
              }}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>کارتی پێشوو</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((i) => (i + 1) % deck.length);
              }}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
            >
              <span>کارتی دواتر</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
