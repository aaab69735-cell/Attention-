import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import type { LearningItem, PdfBook, QuizAttempt, QuizDirection, QuizQuestion } from '../../types/learning';
import { generateQuizQuestions, scoreQuiz } from '../../utils/learningLogic';

interface QuizViewProps {
  items: LearningItem[];
  books: PdfBook[];
  quizAttempts: QuizAttempt[];
  selectedBookId: string;
  onSelectBookId: (bookId: string) => void;
  onSubmitQuiz: (payload: { bookId: string; category: string; score: number; total: number }) => Promise<void>;
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => void;
}

export const QuizView: React.FC<QuizViewProps> = ({
  items,
  books,
  quizAttempts,
  selectedBookId,
  onSelectBookId,
  onSubmitQuiz,
  onSpeak,
}) => {
  const [category, setCategory] = useState('all');
  const [direction, setDirection] = useState<QuizDirection>('mixed');
  const [questionCount, setQuestionCount] = useState<number>(8);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<'setup' | 'active' | 'results'>('setup');
  const [savingResult, setSavingResult] = useState(false);

  const pool = useMemo(() => {
    return items.filter((i) => {
      if (selectedBookId !== 'all' && i.bookId !== selectedBookId) return false;
      if (category !== 'all' && i.category !== category) return false;
      return true;
    });
  }, [items, selectedBookId, category]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (selectedBookId === 'all' || item.bookId === selectedBookId) {
        set.add(item.category);
      }
    }
    return ['all', ...Array.from(set)];
  }, [items, selectedBookId]);

  const startQuiz = () => {
    const generated = generateQuizQuestions(pool, questionCount, direction, Date.now());
    setQuestions(generated);
    setAnswers({});
    setCurrentIdx(0);
    setPhase('active');
  };

  const currentQuestion = questions[currentIdx] ?? null;
  const currentSelected = currentQuestion ? answers[currentQuestion.id] : undefined;

  const handleSelectAnswer = (option: string) => {
    if (!currentQuestion || answers[currentQuestion.id]) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: option }));
  };

  const handleAdvance = async () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      return;
    }
    const result = scoreQuiz(questions, answers);
    setPhase('results');
    setSavingResult(true);
    try {
      await onSubmitQuiz({
        bookId: selectedBookId,
        category: category === 'all' ? 'هەموو بەشەکان' : category,
        score: result.score,
        total: result.total,
      });
    } finally {
      setSavingResult(false);
    }
  };

  const quizResult = useMemo(() => scoreQuiz(questions, answers), [questions, answers]);

  return (
    <div className="space-y-6">
      {phase === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-900 font-display">
                ئامادەکردنی تاقیکردنەوە
              </h2>
              <p className="text-sm text-slate-600">
                دەتوانیت لە هەموو وشە و ڕستەکانی کتێبەکان یان هەر فایلی PDFـێکی بارکراو تاقیکردنەوە دروست بکەیت.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="quiz-book-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                  سەرچاوەی کتێب یان PDF
                </label>
                <select
                  id="quiz-book-select"
                  value={selectedBookId}
                  onChange={(e) => {
                    onSelectBookId(e.target.value);
                    setCategory('all');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <option value="all">هەموو کتێب و PDFـەکان</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="quiz-cat-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                  بەشی بابەت
                </label>
                <select
                  id="quiz-cat-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'all' ? 'هەموو بەشەکان' : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="quiz-dir-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                  شێوازی پرسیارەکان
                </label>
                <select
                  id="quiz-dir-select"
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as QuizDirection)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <option value="mixed">تێکەڵ (قەواعدی، عێراقی، کوردی)</option>
                  <option value="ar_to_ku">عەرەبی قەواعدی بۆ کوردی</option>
                  <option value="iq_to_ku">جڵفەی عێراقی بۆ کوردی</option>
                  <option value="ku_to_ar">کوردی بۆ عەرەبی</option>
                </select>
              </div>

              <div>
                <label htmlFor="quiz-count-select" className="block text-xs font-medium text-slate-700 mb-1.5">
                  ژمارەی پرسیارەکان
                </label>
                <select
                  id="quiz-count-select"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                >
                  <option value={5}>٥ پرسیار</option>
                  <option value={8}>٨ پرسیار</option>
                  <option value={12}>١٢ پرسیار</option>
                  <option value={15}>١٥ پرسیار</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <span className="text-xs text-slate-500 tabular-nums">
                وشە و ڕستەی بەردەست لەم فلتەرەدا: {pool.length}
              </span>
              <button
                type="button"
                disabled={pool.length < 2}
                onClick={startQuiz}
                className="px-6 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#095D48] text-white text-sm font-semibold disabled:opacity-50"
              >
                دەستپێکردنی تاقیکردنەوە
              </button>
            </div>
          </section>

          {/* Past Attempts */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 font-display">
              ئەنجامە تۆمارکراوەکانی پێشوو
            </h3>
            {quizAttempts.length === 0 ? (
              <p className="text-sm text-slate-500">هێشتا هیچ تاقیکردنەوەیەکت ئەنجام نەداوە.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {quizAttempts.slice(0, 6).map((attempt) => (
                  <div key={attempt.id} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold text-slate-800">{attempt.category}</p>
                      <p className="text-xs text-slate-400">
                        {new Date(attempt.createdAt).toLocaleDateString('ku-IQ')}
                      </p>
                    </div>
                    <div className="text-left font-mono-num">
                      <span className="font-bold text-[#0D7A5F]">{attempt.percentage}%</span>
                      <span className="text-xs text-slate-500 block">
                        {attempt.score}/{attempt.total}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {phase === 'active' && currentQuestion && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>تاقیکردنەوەی چالاک</span>
              <span className="font-mono-num">
                پرسیاری {currentIdx + 1} لە {questions.length}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0D7A5F] transition-all duration-200"
                style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <p className="text-xl sm:text-2xl font-bold text-slate-900 arabic-text leading-relaxed">
                {currentQuestion.prompt}
              </p>
              <button
                type="button"
                onClick={() => onSpeak(currentQuestion.audioText, 'ar', `quiz-${currentQuestion.id}`)}
                aria-label="گوێگرتن لە پرسیار"
                className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#0D7A5F] text-[#0D7A5F] shrink-0"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            {currentQuestion.subPrompt && (
              <p className="text-xs text-slate-600">{currentQuestion.subPrompt}</p>
            )}
          </div>

          <div className="space-y-3">
            {currentQuestion.options.map((option) => {
              const isChosen = currentSelected === option;
              const isCorrect = option === currentQuestion.correctAnswer;
              let btnStyle = 'bg-white border-slate-200 hover:border-[#0D7A5F] text-slate-800';
              if (currentSelected) {
                if (isCorrect) btnStyle = 'bg-emerald-50 border-[#0D7A5F] text-[#0D7A5F] font-semibold';
                else if (isChosen) btnStyle = 'bg-red-50 border-red-400 text-red-700';
                else btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
              }
              return (
                <button
                  key={option}
                  type="button"
                  disabled={Boolean(currentSelected)}
                  onClick={() => handleSelectAnswer(option)}
                  className={`w-full text-right px-4 py-3.5 rounded-xl border text-sm transition-colors flex items-center justify-between gap-3 ${btnStyle}`}
                >
                  <span>{option}</span>
                  {currentSelected && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  {currentSelected && isChosen && !isCorrect && <XCircle className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {currentSelected && (
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-600">{currentQuestion.explanationKu}</p>
              <button
                type="button"
                onClick={handleAdvance}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {currentIdx + 1 < questions.length ? 'پرسیاری دواتر' : 'بینینی ئەنجامی کۆتایی'}
              </button>
            </div>
          )}
        </section>
      )}

      {phase === 'results' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-3 pb-6 border-b border-slate-200">
            <Award className="w-12 h-12 text-[#0D7A5F] mx-auto" />
            <h3 className="text-2xl font-bold text-slate-900 font-display">
              ئەنجامی تاقیکردنەوە
            </h3>
            <p className="text-3xl font-bold font-mono-num text-[#0D7A5F]">
              {quizResult.percentage}%
            </p>
            <p className="text-sm text-slate-600 font-mono-num">
              وەڵامی دروست: {quizResult.score} لە {quizResult.total}
              {savingResult ? ' · تۆمار دەکرێت...' : ' · لە پێشکەوتنی خوێندنت تۆمارکرا'}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={startQuiz}
                className="px-5 py-2.5 rounded-xl bg-[#0D7A5F] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>دووبارە تاقیکردنەوە</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold"
              >
                گۆڕینی ڕێکخستنەکان
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {questions.map((q, idx) => {
              const detail = quizResult.details[idx];
              return (
                <div key={q.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">پرسیاری {idx + 1}</span>
                    <span className={detail.isCorrect ? 'text-[#0D7A5F] font-semibold' : 'text-red-600 font-semibold'}>
                      {detail.isCorrect ? 'دروست' : 'هەڵە'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 arabic-text">{q.prompt}</p>
                  <p className="text-xs text-slate-600">{q.explanationKu}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
