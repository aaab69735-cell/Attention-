import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Volume2, X } from 'lucide-react';
import type { LearningItem, PdfBook } from '../../types/learning';
import { filterLearningItems } from '../../utils/learningLogic';

interface WordsViewProps {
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

export const WordsView: React.FC<WordsViewProps> = ({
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
  const [showAddForm, setShowAddForm] = useState(false);

  const [newKurdish, setNewKurdish] = useState('');
  const [newMsa, setNewMsa] = useState('');
  const [newIraqi, setNewIraqi] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newCategory, setNewCategory] = useState('وشەی گشتی');
  const [saving, setSaving] = useState(false);

  const wordsOnly = useMemo(() => items.filter((i) => i.type === 'word'), [items]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const w of wordsOnly) {
      if (selectedBookId === 'all' || w.bookId === selectedBookId) {
        set.add(w.category);
      }
    }
    return ['all', ...Array.from(set)];
  }, [wordsOnly, selectedBookId]);

  const filtered = useMemo(
    () =>
      filterLearningItems(wordsOnly, {
        type: 'word',
        bookId: selectedBookId,
        category: selectedCategory,
        query,
      }),
    [wordsOnly, selectedBookId, selectedCategory, query]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKurdish.trim() || !newMsa.trim()) return;
    setSaving(true);
    try {
      await onAddItem({
        bookId: selectedBookId !== 'all' ? selectedBookId : books[0]?.id ?? 'book-iraqi-arabic-guide',
        type: 'word',
        category: newCategory.trim() || 'وشەی گشتی',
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
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="گەڕان لە وشەکاندا بە کوردی یان عەرەبی..."
              aria-label="گەڕان لە وشەکاندا"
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
              aria-label="فلتەری کتێبی وشەکان"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 focus:outline-none focus:border-[#0D7A5F]"
            >
              <option value="all">هەموو کتێبەکان</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showAddForm ? 'داخستن' : 'زیادکردنی وشە'}</span>
            </button>
          </div>
        </div>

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

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-base font-bold text-slate-900 font-display">زیادکردنی وشەی نوێ</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={newMsa}
              onChange={(e) => setNewMsa(e.target.value)}
              placeholder="وشەی عەرەبی قەواعدی (نموونە: ماء)"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm arabic-text"
            />
            <input
              type="text"
              required
              value={newKurdish}
              onChange={(e) => setNewKurdish(e.target.value)}
              placeholder="واتای کوردیی سۆرانی (نموونە: ئاو)"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={newIraqi}
              onChange={(e) => setNewIraqi(e.target.value)}
              placeholder="بە عێراقی (نموونە: مي)"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm arabic-text"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newPhonetic}
                onChange={(e) => setNewPhonetic(e.target.value)}
                placeholder="خوێندنەوە (مەی)"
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
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold"
            >
              {saving ? 'تۆمار دەکرێت...' : 'پاشەکەوتکردنی وشە'}
            </button>
          </div>
        </form>
      )}

      <div className="text-xs text-slate-500 tabular-nums">
        پیشاندانی {filtered.length} وشە · {filtered.filter((w) => w.isCompleted).length} لەبەرکراو
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-600">
          هیچ وشەیەک بەپێی گەڕانەکەت نەدۆزرایەوە.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((word) => (
            <article
              key={word.id}
              className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                word.isCompleted ? 'border-[#0D7A5F]/40 bg-[#0D7A5F]/[0.02]' : 'border-slate-200'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{word.category}</span>
                  <span>{word.isCompleted ? 'لەبەرکراوە' : 'نوێ'}</span>
                </div>

                <div>
                  <p className="text-2xl font-bold text-slate-900 arabic-text">{word.msaArabic}</p>
                  <p className="text-sm text-[#B45309] font-medium mt-1 arabic-text">
                    عێراقی: {word.iraqiArabic} ({word.iraqiPhonetic})
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <p className="text-base font-bold text-[#0D7A5F]">{word.kurdish}</p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSpeak(word.msaArabic, 'ar', `word-ar-${word.id}`)}
                    aria-label={`گوێگرتن لە وشەی ${word.msaArabic}`}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>{playingKey === `word-ar-${word.id}` ? 'دەنگ...' : 'عەرەبی'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(word.kurdish, 'ckb', `word-ku-${word.id}`)}
                    aria-label={`گوێگرتن لە واتای ${word.kurdish}`}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 inline-flex items-center gap-1"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>{playingKey === `word-ku-${word.id}` ? 'دەنگ...' : 'کوردی'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleComplete(word.id, !word.isCompleted)}
                  aria-label={`نیشانەکردنی ${word.kurdish}`}
                  className={`p-2 rounded-lg transition-colors ${
                    word.isCompleted
                      ? 'bg-[#0D7A5F] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
