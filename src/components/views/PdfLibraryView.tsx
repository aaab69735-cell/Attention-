import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Eye,
  FileText,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { LearningItem, NavSection, PdfBook } from '../../types/learning';

interface PdfLibraryViewProps {
  books: PdfBook[];
  items: LearningItem[];
  onUploadPdf: (file: File, title: string, author: string) => Promise<void>;
  onGenerateFromPdf: (bookId: string, mode: 'story' | 'lesson') => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
  onOpenSectionWithBook: (section: NavSection, bookId: string) => void;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => void;
}

export const PdfLibraryView: React.FC<PdfLibraryViewProps> = ({
  books,
  items,
  onUploadPdf,
  onGenerateFromPdf,
  onDeleteBook,
  onOpenSectionWithBook,
  onSpeak,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewBookId, setPreviewBookId] = useState<string | null>(books[0]?.id ?? null);
  const [previewSearch, setPreviewSearch] = useState('');
  const [busyBookAction, setBusyBookAction] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (file: File | null) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('تکایە تەنها فایلی جۆری PDF هەڵبژێرە.');
      return;
    }
    setSelectedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.pdf$/i, ''));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('تکایە سەرەتا فایلی PDF هەڵبژێرە.');
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onUploadPdf(selectedFile, title, author);
      setStatusMsg('فایلی PDF بە سەرکەوتوویی بارکرا و وشە و ڕستەکانی ناوی خوێنرانەوە و پاشەکەوت کران.');
      setSelectedFile(null);
      setTitle('');
      setAuthor('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'هەڵە لە بارکردنی PDF ڕوویدا.');
    } finally {
      setUploading(false);
    }
  };

  const handleGenerate = async (bookId: string, mode: 'story' | 'lesson') => {
    setBusyBookAction(`${bookId}:${mode}`);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onGenerateFromPdf(bookId, mode);
      setStatusMsg(
        mode === 'story'
          ? 'چیرۆکێکی نوێ لە ناوەڕۆکی ئەم PDFـە دروستکرا و لە بەشی چیرۆکەکان زیادکرا.'
          : 'وانە و ڕستەی نوێ لە ناوەڕۆکی ئەم PDFـە دروستکران و هەڵگیران.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'دروستکردنی ناوەڕۆک سەرکەوتوو نەبوو.');
    } finally {
      setBusyBookAction(null);
    }
  };

  const previewBook = books.find((b) => b.id === previewBookId) ?? null;
  const previewBookItems = previewBook
    ? items.filter((i) => {
        if (i.bookId !== previewBook.id) return false;
        const q = previewSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          i.kurdish.toLowerCase().includes(q) ||
          i.msaArabic.includes(q) ||
          i.iraqiArabic.includes(q) ||
          i.iraqiPhonetic.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
        );
      })
    : [];

  return (
    <div className="space-y-8">
      {/* Upload Section */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900 font-display">
            بارکردنی فایلی PDF و دەرهێنانی وشە و ڕستەکان
          </h2>
          <p className="text-sm text-slate-600">
            هەر کتێب یان فایلێکی PDF باربکەیت دەخوێنرێتەوە، لە بەشی کتێبەکان هەڵدەگیرێت و بۆ دروستکردنی وانە، چیرۆک و تاقیکردنەوە بەکاردێت.
          </p>
        </div>

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files?.[0] ?? null);
            }}
            className="border-2 border-dashed border-slate-300 hover:border-[#0D7A5F] rounded-2xl p-6 text-center bg-slate-50/70 transition-colors"
          >
            <input
              ref={fileInputRef}
              id="pdf-file-input"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <Upload className="w-8 h-8 text-[#0D7A5F] mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">
              {selectedFile ? selectedFile.name : 'فایلی PDF لێرە دابنێ یان هەڵیبژێرە'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              پشتگیری PDFـی نووسراو و سکانکراو دەکات (تا ٥٠ مێگابایت)
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#0D7A5F] text-xs font-semibold text-slate-800"
            >
              هەڵبژاردنی فایلی PDF
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pdf-title" className="block text-xs font-medium text-slate-700 mb-1">
                ناونیشانی کتێب / وانە
              </label>
              <input
                id="pdf-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="بۆ نموونە: فێربوونی عەرەبی بازرگانی"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pdf-author" className="block text-xs font-medium text-slate-700 mb-1">
                نووسەر یان سەرچاوە (ئارەزوومەندانە)
              </label>
              <input
                id="pdf-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="ناوی نووسەر"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#0D7A5F] rounded-xl px-4 py-3 text-sm font-medium">
              {statusMsg}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="px-6 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{uploading ? 'دەخوێنرێتەوە و تۆمار دەکرێت...' : 'بارکردن و خوێندنەوەی PDF'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Books Library & Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 space-y-4">
          <h3 className="text-lg font-bold text-slate-900 font-display">
            کتێب و فایلە هەڵگیراوەکانی PDF ({books.length})
          </h3>

          {books.map((book) => {
            const isSelected = previewBookId === book.id;
            return (
              <article
                key={book.id}
                className={`bg-white border rounded-2xl p-5 space-y-4 transition-colors ${
                  isSelected ? 'border-[#0D7A5F] ring-1 ring-[#0D7A5F]' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{book.isPreloaded ? 'کتێبی بنەڕەتی' : 'بارکراوی بەکارهێنەر'}</span>
                      <span aria-hidden="true">·</span>
                      <span>نووسەر: {book.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{book.pageCount} لاپەڕە</span>
                    </div>
                    <h4 className="text-base font-bold text-slate-900 font-display">
                      {book.title}
                    </h4>
                  </div>

                  {!book.isPreloaded && (
                    <button
                      type="button"
                      onClick={() => onDeleteBook(book.id)}
                      aria-label={`سڕینەوەی ${book.title}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {book.extractedSummary}
                </p>

                <div className="text-xs text-slate-500 tabular-nums">
                  {book.itemCount} وشە و ڕستەی خوێندراوە · {book.storyCount} چیرۆک
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPreviewBookId(book.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>پشکنین و بینینی PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenSectionWithBook('sentences', book.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>وانەکانی</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenSectionWithBook('quiz', book.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>تاقیکردنەوە</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyBookAction !== null}
                    onClick={() => handleGenerate(book.id, 'story')}
                    className="px-3 py-1.5 rounded-lg bg-[#0D7A5F] hover:bg-[#095D48] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {busyBookAction === `${book.id}:story` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5" />
                    )}
                    <span>دروستکردنی چیرۆک</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyBookAction !== null}
                    onClick={() => handleGenerate(book.id, 'lesson')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {busyBookAction === `${book.id}:lesson` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>وانەی زیاتر</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        {/* Extracted Content Inspector */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          {previewBook ? (
            <>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    ناوەڕۆکی خوێندراوەی کتێب · {previewBook.pageCount} لاپەڕە
                  </p>
                  <h4 className="text-base font-bold text-slate-900 truncate font-display">
                    {previewBook.title}
                  </h4>
                </div>
                <a
                  href={previewBook.fileUrl}
                  download={previewBook.fileName}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>داگرتنی فایلی PDF</span>
                </a>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={previewSearch}
                  onChange={(e) => setPreviewSearch(e.target.value)}
                  placeholder="گەڕان لە وشە و ڕستەکانی ئەم کتێبەدا..."
                  aria-label="گەڕان لە ناوەڕۆکی کتێب"
                  className="w-full pr-10 pl-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-[#0D7A5F]"
                />
              </div>

              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-slate-500 tabular-nums">
                  پیشاندانی {previewBookItems.length} لە {previewBook.itemCount} وشە و ڕستەی خوێندراوە
                </h5>
                <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto pr-1">
                  {previewBookItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      هیچ وشە یان ڕستەیەک بەپێی گەڕانەکە نەدۆزرایەوە.
                    </p>
                  ) : (
                    previewBookItems.map((it) => (
                      <div key={it.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <span className="text-[11px] text-slate-400 block">
                            {it.type === 'word' ? 'وشە' : 'ڕستە'} · {it.category}
                          </span>
                          <p className="text-sm font-bold text-slate-900 arabic-text">
                            {it.msaArabic}
                          </p>
                          <p className="text-xs text-[#B45309] arabic-text">
                            عێراقی: {it.iraqiArabic} ({it.iraqiPhonetic})
                          </p>
                          <p className="text-xs font-semibold text-[#0D7A5F]">{it.kurdish}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSpeak(it.msaArabic, 'ar', `pdf-item-${it.id}`)}
                          aria-label={`گوێگرتن لە ${it.msaArabic}`}
                          className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0D7A5F] shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">کتێبێک هەڵبژێرە بۆ بینینی ناوەڕۆکەکەی.</p>
          )}
        </section>
      </div>
    </div>
  );
};
