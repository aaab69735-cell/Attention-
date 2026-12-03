import React from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  FileText,
  Headphones,
  Layers,
  MessageSquare,
  Mic,
  Volume2,
} from 'lucide-react';
import type { LearningItem, NavSection, PdfBook, ProgressSummary } from '../../types/learning';

interface HomeViewProps {
  books: PdfBook[];
  items: LearningItem[];
  progress: ProgressSummary;
  onNavigate: (section: NavSection, bookId?: string) => void;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => void;
  playingKey: string | null;
}

export const HomeView: React.FC<HomeViewProps> = ({
  books,
  items,
  progress,
  onNavigate,
  onSpeak,
  playingKey,
}) => {
  const spotlightItem =
    items.find((i) => i.type === 'sentence' && !i.isCompleted) ?? items[0] ?? null;
  const primaryBook = books[0] ?? null;

  const quickSections: Array<{
    id: NavSection;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'sentences',
      title: 'فێربوونی ڕستەکان',
      desc: 'ڕستەی ڕۆژانە بە قەواعدی و جڵفەی عێراقی لەگەڵ وەرگێڕانی کوردی',
      icon: MessageSquare,
    },
    {
      id: 'words',
      title: 'فێربوونی وشەکان',
      desc: 'وشە سەرەکییەکان بەپێی بەشەکان لەگەڵ خوێندنەوەی دەنگی',
      icon: Layers,
    },
    {
      id: 'stories',
      title: 'چیرۆکەکان',
      desc: 'گفتوگۆ و چیرۆکی دووزمانە بە دەنگی عەرەبی و کوردی',
      icon: BookOpen,
    },
    {
      id: 'listening',
      title: 'گوێگرتن',
      desc: 'ڕاهێنانی گوێگرتن و تێگەیشتن بە خێرایی جیاواز',
      icon: Headphones,
    },
    {
      id: 'speaking',
      title: 'قسەکردن',
      desc: 'ڕاهێنانی گۆکردن و تاقیکردنەوەی دەنگی خۆت بە مایکرۆفۆن',
      icon: Mic,
    },
    {
      id: 'quiz',
      title: 'تاقیکردنەوە',
      desc: 'هەڵسەنگاندنی ئاستت لە وشە، ڕستە و ناوەڕۆکی کتێبەکان',
      icon: CheckSquare,
    },
    {
      id: 'flashcards',
      title: 'کارتی بیرخستنەوە',
      desc: 'کارتە زیرەکەکان بۆ لەبەرکردن و پێداچوونەوەی خێرا',
      icon: Award,
    },
    {
      id: 'pdfs',
      title: 'بەشی PDF و کتێبەکان',
      desc: 'بارکردنی فایلی PDF و دروستکردنی وانە و چیرۆک و تاقیکردنەوە',
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#0D7A5F]">
              فێرگەی کوردی · عەرەبی قەواعدی · جڵفەی عێراقی
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 leading-tight font-display">
              فێربوونی زمانی عەرەبی و جڵفەی عێراقی بە شێوەیەکی ئاسان و پڕۆفیشناڵ
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-2xl">
              لە کتێبە سەرەکییەکان و فایلی PDFـی تایبەت بە خۆتەوە ڕستە، وشە، چیرۆکی گفتوگۆ،
              ڕاهێنانی گوێگرتن، قسەکردن و تاقیکردنەوە بە وەرگێڕانی کوردی و خوێندنەوەی دەنگی بخوێنە.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sentences')}
              className="px-5 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>دەستپێکردنی خوێندن</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pdfs')}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              بارکردنی فایلی PDF
            </button>
          </div>
        </div>

        {/* Daily Phrase Spotlight */}
        <div className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>ڕستەی هەڵبژێردراوی ئەمڕۆ</span>
            {spotlightItem && <span>{spotlightItem.category}</span>}
          </div>

          {spotlightItem ? (
            <div className="space-y-3">
              <div>
                <p className="text-xs text-slate-500 mb-1">عەرەبی قەواعدی</p>
                <p className="text-xl font-bold text-slate-900 arabic-text">
                  {spotlightItem.msaArabic}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs text-[#B45309] mb-1">جڵفەی عێراقی</p>
                <p className="text-lg font-semibold text-slate-800 arabic-text">
                  {spotlightItem.iraqiArabic}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  خوێندنەوە: {spotlightItem.iraqiPhonetic}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs text-slate-500 mb-1">وەرگێڕانی کوردی</p>
                <p className="text-base font-semibold text-[#0D7A5F]">{spotlightItem.kurdish}</p>
              </div>
            </div>
          ) : null}

          {spotlightItem && (
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => onSpeak(spotlightItem.msaArabic, 'ar', `home-ar-${spotlightItem.id}`)}
                className="flex-1 py-2 px-3 rounded-lg bg-white border border-slate-200 hover:border-[#0D7A5F] text-xs font-medium text-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#0D7A5F]" />
                <span>{playingKey === `home-ar-${spotlightItem.id}` ? 'دەنگ لێدەدرێت' : 'دەنگی عەرەبی'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSpeak(spotlightItem.kurdish, 'ckb', `home-ku-${spotlightItem.id}`)}
                className="flex-1 py-2 px-3 rounded-lg bg-white border border-slate-200 hover:border-[#0D7A5F] text-xs font-medium text-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#B45309]" />
                <span>{playingKey === `home-ku-${spotlightItem.id}` ? 'دەنگ لێدەدرێت' : 'دەنگی کوردی'}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">ڕستەی تەواوکراو</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num">
            {progress.completedSentences}{' '}
            <span className="text-sm font-normal text-slate-400">/ {progress.totalSentences}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">وشەی تەواوکراو</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num">
            {progress.completedWords}{' '}
            <span className="text-sm font-normal text-slate-400">/ {progress.totalWords}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">ڕێژەی تاقیکردنەوەکان</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num">
            {progress.averageQuizScore}%
            <span className="text-xs font-normal text-slate-400 mr-2">({progress.quizAttempts} جار)</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">کۆی خاڵی خوێندن</p>
          <p className="text-2xl font-bold text-[#0D7A5F] font-mono-num">{progress.xp} XP</p>
        </div>
      </section>

      {/* Primary Loaded PDF Book Banner */}
      {primaryBook && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>کتێبی سەرەکی بارکراو</span>
              <span aria-hidden="true">·</span>
              <span>نووسەر: {primaryBook.author}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{primaryBook.pageCount} لاپەڕە</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{primaryBook.itemCount} وشە و ڕستە</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 font-display">{primaryBook.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{primaryBook.extractedSummary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('pdfs')}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors whitespace-nowrap inline-flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>کردنەوەی کتێبخانەی PDF</span>
            </button>
          </div>
        </section>
      )}

      {/* All Interactive Learning Modules Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 font-display">بەشەکانی فێربوون</h3>
          <button
            type="button"
            onClick={() => onNavigate('progress')}
            className="text-sm font-medium text-[#0D7A5F] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>بینینی وردەکاری پێشکەوتن</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickSections.map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onNavigate(sec.id)}
                className="bg-white border border-slate-200 hover:border-[#0D7A5F] rounded-xl p-5 text-right transition-colors flex flex-col justify-between gap-4 group"
              >
                <div className="w-10 h-10 rounded-lg bg-slate-100 group-hover:bg-[#0D7A5F]/10 text-slate-700 group-hover:text-[#0D7A5F] flex items-center justify-center transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-base font-bold text-slate-900 font-display">{sec.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{sec.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
