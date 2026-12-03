import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ProgressSummary, QuizAttempt } from '../../types/learning';

interface ProgressViewProps {
  progress: ProgressSummary;
  quizAttempts: QuizAttempt[];
  onResetProgress: () => Promise<void>;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  progress,
  quizAttempts,
  onResetProgress,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const overallPercent =
    progress.totalItems > 0 ? Math.round((progress.completedItems / progress.totalItems) * 100) : 0;

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetProgress();
      setConfirmOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">پێشکەوتنی گشتی</p>
          <p className="text-2xl font-bold text-[#0D7A5F] font-mono-num">{overallPercent}%</p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {progress.completedItems} لە {progress.totalItems} بابەت
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">کارتی لەبەرکراو</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num">
            {progress.knownFlashcards}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            چیرۆکی تەواوکراو: {progress.completedStories} / {progress.totalStories}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">گوێگرتن و قسەکردن</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num">
            {progress.listeningSessions + progress.speakingSessions}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            گوێگرتن: {progress.listeningSessions} · قسەکردن: {progress.speakingSessions}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">تێکڕای تاقیکردنەوە</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num">
            {progress.averageQuizScore}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">کۆی خاڵ: {progress.xp} XP</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category Mastery Breakdown */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 font-display">
              ئاستی فێربوون بەپێی بەشەکان
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {progress.categoryStats.length} بەش
            </span>
          </div>

          <div className="space-y-4">
            {progress.categoryStats.map((cat) => (
              <div key={cat.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-medium text-slate-800">{cat.category}</span>
                  <span className="font-mono-num text-slate-600">
                    {cat.completed}/{cat.total} ({cat.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0D7A5F] transition-all duration-300"
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Quiz History & Reset Controls */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 font-display">
              مێژووی تاقیکردنەوەکان
            </h3>
            {quizAttempts.length === 0 ? (
              <p className="text-sm text-slate-500">
                هێشتا هیچ تاقیکردنەوەیەکت ئەنجام نەداوە.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 font-medium">بەش</th>
                      <th className="py-2 font-medium text-left">نمرە</th>
                      <th className="py-2 font-medium text-left">ڕێژە</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quizAttempts.slice(0, 10).map((q) => (
                      <tr key={q.id}>
                        <td className="py-2.5 text-slate-800 font-medium">{q.category}</td>
                        <td className="py-2.5 text-left font-mono-num text-slate-600">
                          {q.score}/{q.total}
                        </td>
                        <td className="py-2.5 text-left font-mono-num font-bold text-[#0D7A5F]">
                          {q.percentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900 font-display">
              سفرکردنەوەی پێشکەوتن
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              ئەگەر دەتەوێت لە سەرەتاوە دەستپێبکەیتەوە، دەتوانیت ئامارەکانی خوێندن سفر بکەیتەوە (کتێبە بارکراوەکانی PDF وەک خۆیان دەمێننەوە).
            </p>
            {!confirmOpen ? (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>سفرکردنەوەی پێشکەوتن</span>
              </button>
            ) : (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-2.5">
                <p className="text-xs font-semibold text-red-800">
                  دڵنیایت دەتەوێت هەموو پێشکەوتنی خوێندنت سفر بکەیتەوە؟
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleConfirmReset}
                    className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                  >
                    {resetting ? 'سفر دەکرێتەوە...' : 'بەڵێ، سفری بکەرەوە'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700"
                  >
                    پاشگەزبوونەوە
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
