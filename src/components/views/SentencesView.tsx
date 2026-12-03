import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Volume2, X } from 'lucide-react';
import type { LearningItem, PdfBook } from '../../types/learning';
import { filterLearningItems } from '../../utils/learningLogic';

interface SentencesViewProps {
  items: LearningItem[];
  books: PdfBook[];
  selectedBookId: string;
  onSelectBookId: (bookId: string) => void;
  onToggleComplete: (itemId: string, completed: boolean) => Promise<void>;
  onAddItem: (payload: {
    bookId: string;
    type: 'word' | 'sentence';
    category: string;
    kurdish: string;
    iraqiArabic: string;
    iraqiPhonetic: string;
    msaArabic: string;
  }) => Promise<void>;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => void;
  playingKey: string | null;
}

export const SentencesView: React.FC<SentencesViewProps> = ({
  items,
  books,
  selectedBookId,
  onSelectBookId,
  onToggleComplete,
  onAddItem,
  onSpeak,
  playingKey,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newKurdish, setNewKurdish] = useState('');
  const [newMsa, setNewMsa] = useState('');
  const [newIraqi, setNewIraqi] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newCategory, setNewCategory] = useState('ڕستەی گشتی');
  const [saving, setSaving] = useState(false);

  const sentencesOnly = useMemo(() => items.filter((i) => i.type === 'sentence'), [items]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of sentencesOnly) {
      if (selectedBookId === 'all' || s.bookId === selectedBookId) {
        set.add(s.category);
      }
    }
    return ['all', ...Array.from(set)];
  }, [sentencesOnly, selectedBookId]);

  const filtered = useMemo(
    () =>
      filterLearningItems(sentencesOnly, {
        type: 'sentence',
        bookId: selectedBookId,
        category: selectedCategory,
        query,
        onlyIncomplete,
      }),
    [sentencesOnly, selectedBookId, selectedCategory, query, onlyIncomplete]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKurdish.trim() || !newMsa.trim()) return;
    setSaving(true);
    try {
      await onAddItem({
        bookId: selectedBookId !== 'all' ? selectedBookId : books[0]?.id ?? 'book-iraqi-arabic-guide',
        type: 'sentence',
        category: newCategory.trim() || 'ڕستەی گشتی',
        kurdish: newKurdish.trim(),
        msaArabic: newMsa.trim(),
        iraqiArabic: (newIraqi || newMsa).trim(),
        iraqiPhonetic: (newPhonetic || newIraqi || newMsa).trim(),
      });
      setNewKurdish('');
      setNewMsa('');
      setNewIraqi('');
      setNewPhonetic('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="گەڕان بەدوای ڕستە (کوردی، عەرەبی قەواعدی، یان جڵفەی عێراقی)..."
              aria-label="گەڕان لە ڕستەکاندا"
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-[#0D7A5F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedBookId}
              onChange={(e) => {
                onSelectBookId(e.target.value);
                setSelectedCategory('all');
              }}
              aria-label="هەڵبژاردنی کتێب"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-[#0D7A5F]"
            >
              <option value="all">هەموو کتێب و PDFـەکان</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyIncomplete((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                onlyIncomplete
                  ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              تەنها فێرنەبووەکان
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showAddForm ? 'داخستن' : 'زیادکردنی ڕستە'}</span>
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#0D7A5F] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat === 'all' ? 'هەموو بەشەکان' : cat}
            </button>
          ))}
        </div>
      </section>

      {/* Add Sentence Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-base font-bold text-slate-900 font-display">زیادکردنی ڕستەی نوێ</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ڕستەی عەرەبی قەواعدی
              </label>
              <input
                type="text"
                required
                value={newMsa}
                onChange={(e) => setNewMsa(e.target.value)}
                placeholder="بۆ نموونە: كيف حالك اليوم؟"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm arabic-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                وەرگێڕانی کوردیی سۆرانی
              </label>
              <input
                type="text"
                required
                value={newKurdish}
                onChange={(e) => setNewKurdish(e.target.value)}
                placeholder="بۆ نموونە: ئەمڕۆ چۆنیت؟"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                جڵفەی عێراقی (عەرەبی)
              </label>
              <input
                type="text"
                value={newIraqi}
                onChange={(e) => setNewIraqi(e.target.value)}
                placeholder="بۆ نموونە: شلونك اليوم؟"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm arabic-text"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                خوێندنەوەی عێراقی بە کوردی و بەش
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPhonetic}
                  onChange={(e) => setNewPhonetic(e.target.value)}
                  placeholder="شلۆنەک ئەلیوم؟"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="بەش"
                  className="w-36 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'تۆمار دەکرێت...' : 'پاشەکەوتکردنی ڕستە'}
            </button>
          </div>
        </form>
      )}

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="tabular-nums">پیشاندانی {filtered.length} ڕستە</span>
        <span className="tabular-nums">
          {filtered.filter((f) => f.isCompleted).length} تەواوکراو لەم لیستەدا
        </span>
      </div>

      {/* Sentences List — Every Arabic sentence has Kurdish translation directly underneath */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">هیچ ڕستەیەک نەدۆزرایەوە</p>
          <p className="text-sm text-slate-500">
            وشەی گەڕانەکە بگۆڕە یان بەشێکی تر هەڵبژێرە.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                item.isCompleted ? 'border-[#0D7A5F]/40 bg-[#0D7A5F]/[0.02]' : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{item.category}</span>
                  <span>{item.isCompleted ? 'فێربوویت' : 'لە خوێندندایە'}</span>
                </div>

                {/* Arabic MSA */}
                <div>
                  <p className="text-xs text-slate-500 mb-0.5">عەرەبی قەواعدی</p>
                  <p className="text-lg font-bold text-slate-900 arabic-text leading-relaxed">
                    {item.msaArabic}
                  </p>
                </div>

                {/* Iraqi Dialect */}
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs text-[#B45309] mb-0.5">جڵفەی عێراقی</p>
                  <p className="text-base font-semibold text-slate-800 arabic-text leading-relaxed">
                    {item.iraqiArabic}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    خوێندنەوە: {item.iraqiPhonetic}
                  </p>
                </div>

                {/* Kurdish Translation directly underneath Arabic */}
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-500 mb-0.5">وەرگێڕانی کوردی</p>
                  <p className="text-base font-bold text-[#0D7A5F] leading-relaxed">
                    {item.kurdish}
                  </p>
                  {item.notes && (
                    <p className="text-xs text-slate-500 mt-1.5">{item.notes}</p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSpeak(item.msaArabic, 'ar', `sent-msa-${item.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>{playingKey === `sent-msa-${item.id}` ? 'دەوەستێت' : 'قەواعدی'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(item.iraqiArabic, 'ar', `sent-iq-${item.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>{playingKey === `sent-iq-${item.id}` ? 'دەوەستێت' : 'عێراقی'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(item.kurdish, 'ckb', `sent-ku-${item.id}`)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-slate-600" />
                    <span>{playingKey === `sent-ku-${item.id}` ? 'دەوەستێت' : 'کوردی'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleComplete(item.id, !item.isCompleted)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    item.isCompleted
                      ? 'bg-[#0D7A5F] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0D7A5F]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{item.isCompleted ? 'تەواوکراو' : 'نیشانەکردن وەک فێربوو'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
