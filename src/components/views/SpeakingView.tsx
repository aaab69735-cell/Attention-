import React, { useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Play, RotateCcw, Send, Volume2 } from 'lucide-react';
import type { LearningItem } from '../../types/learning';
import { calculatePronunciationScore } from '../../utils/learningLogic';

interface SpeakingViewProps {
  items: LearningItem[];
  onSpeak: (text: string, lang: 'ar' | 'ckb', key: string) => void;
  onRecordSpeakingSession: () => Promise<void>;
  playingKey: string | null;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export const SpeakingView: React.FC<SpeakingViewProps> = ({
  items,
  onSpeak,
  onRecordSpeakingSession,
  playingKey,
}) => {
  const sentences = useMemo(() => items.filter((i) => i.type === 'sentence'), [items]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [dialectMode, setDialectMode] = useState<'msa' | 'iraqi'>('iraqi');

  const [isRecording, setIsRecording] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<{
    score: number;
    matchedWords: number;
    totalWords: number;
    feedbackKu: string;
  } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const currentItem = sentences[selectedIdx % Math.max(1, sentences.length)] ?? items[0] ?? null;
  const targetPhrase = currentItem
    ? dialectMode === 'iraqi'
      ? currentItem.iraqiArabic
      : currentItem.msaArabic
    : '';

  const evaluateTranscript = async (text: string) => {
    setSpokenText(text);
    const res = calculatePronunciationScore(targetPhrase, text);
    setEvaluation(res);
    await onRecordSpeakingSession().catch(() => {});
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const startSpeakingPractice = async () => {
    if (isRecording) {
      stopRecording();
      return;
    }

    setEvaluation(null);
    setSpokenText('');
    setMicNote(null);
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    let startedAnything = false;

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const url = URL.createObjectURL(blob);
          setRecordedUrl(url);

          // If browser SpeechRecognition didn't capture text, try server transcription
          if (!SpeechRec && blob.size > 500) {
            const reader = new FileReader();
            reader.onloadend = async () => {
              const base64 = String(reader.result || '').split(',')[1];
              if (!base64) return;
              try {
                const resp = await fetch('/api/speaking/evaluate', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    audioBase64: base64,
                    mimeType: blob.type || 'audio/webm',
                    targetText: targetPhrase,
                  }),
                });
                if (resp.ok) {
                  const data = await resp.json();
                  setSpokenText(data.transcript || '');
                  setEvaluation(data.evaluation);
                } else {
                  setMicNote('دەنگەکەت تۆمارکرا و دەتوانیت گوێی لێبگریتەوە. بۆ پشکنینی نووسراویش دەتوانیت لە خوارەوە ڕستەکە تاقیبکەیتەوە.');
                }
              } catch {
                setMicNote('دەنگەکەت تۆمارکرا. دەتوانیت گوێی لێبگریتەوە.');
              }
            };
            reader.readAsDataURL(blob);
          }
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        startedAnything = true;
      } catch {
        setMicNote('ڕێگەپێدانی مایکرۆفۆن وەرنەگیرا. دەتوانیت لە خوارەوە ڕستەکە بنووسیت بۆ پشکنین.');
      }
    }

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = dialectMode === 'iraqi' ? 'ar-IQ' : 'ar-SA';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript ?? '';
          if (transcript) {
            evaluateTranscript(transcript);
          }
        };
        rec.onerror = () => {
          setIsRecording(false);
        };
        rec.onend = () => {
          setIsRecording(false);
        };
        rec.start();
        recognitionRef.current = rec;
        startedAnything = true;
      } catch {
        // ignore if recognition unavailable
      }
    }

    if (startedAnything) {
      setIsRecording(true);
    }
  };

  if (!currentItem) {
    return <p className="text-slate-600">هیچ ڕستەیەک بۆ قسەکردن بەردەست نییە.</p>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setDialectMode('iraqi')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                dialectMode === 'iraqi' ? 'bg-white text-[#B45309] shadow-sm' : 'text-slate-600'
              }`}
            >
              ڕاهێنان بە جڵفەی عێراقی
            </button>
            <button
              type="button"
              onClick={() => setDialectMode('msa')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                dialectMode === 'msa' ? 'bg-white text-[#0D7A5F] shadow-sm' : 'text-slate-600'
              }`}
            >
              ڕاهێنان بە عەرەبی قەواعدی
            </button>
          </div>

          <span className="text-xs text-slate-500 font-mono-num">
            {(selectedIdx % sentences.length) + 1} / {sentences.length}
          </span>
        </div>

        {/* Target Phrase */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 space-y-3">
          <p className="text-xs text-slate-500">
            {dialectMode === 'iraqi' ? 'ئەم ڕستە عێراقییە بخوێنەرەوە:' : 'ئەم ڕستە قەواعدییە بخوێنەرەوە:'}
          </p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 arabic-text leading-relaxed">
            {targetPhrase}
          </p>
          {dialectMode === 'iraqi' && (
            <p className="text-sm text-[#B45309]">خوێندنەوەی کوردی: {currentItem.iraqiPhonetic}</p>
          )}
          <div className="pt-2 border-t border-slate-200">
            <p className="text-xs text-slate-500">وەرگێڕانی کوردی</p>
            <p className="text-base font-bold text-[#0D7A5F] mt-0.5">{currentItem.kurdish}</p>
          </div>
        </div>

        {/* Audio & Microphone Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onSpeak(targetPhrase, 'ar', `speak-ref-${currentItem.id}`)}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[#0D7A5F]" />
            <span>{playingKey === `speak-ref-${currentItem.id}` ? 'دەنگ لێدەدرێت' : 'گوێگرتنی نموونە'}</span>
          </button>

          <button
            type="button"
            onClick={startSpeakingPractice}
            className={`px-5 py-2.5 rounded-xl text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-[#0D7A5F] hover:bg-[#095D48]'
            }`}
          >
            {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{isRecording ? 'وەستاندنی تۆمارکردن' : 'قسە بکە بە مایکرۆفۆن'}</span>
          </button>

          {recordedUrl && (
            <button
              type="button"
              onClick={() => {
                const audio = new Audio(recordedUrl);
                audio.play().catch(() => {});
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-[#0D7A5F]" />
              <span>گوێگرتن لە دەنگی خۆت</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedIdx((i) => (i + 1) % sentences.length);
              setEvaluation(null);
              setSpokenText('');
              setManualInput('');
            }}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold mr-auto inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ڕستەی تر</span>
          </button>
        </div>

        {micNote && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
            {micNote}
          </p>
        )}

        {/* Evaluation Result */}
        {evaluation && (
          <div className="border border-slate-200 rounded-2xl p-5 space-y-3 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">ئەنجامی هەڵسەنگاندن</span>
              <span className="text-xl font-bold font-mono-num text-[#0D7A5F]">
                {evaluation.score}%
              </span>
            </div>
            {spokenText && (
              <p className="text-sm text-slate-700 arabic-text">
                ئەوەی خوێندتەوە: <span className="font-semibold">{spokenText}</span>
              </p>
            )}
            <p className="text-sm text-slate-700">{evaluation.feedbackKu}</p>
            <p className="text-xs text-slate-500 font-mono-num">
              وشە دروستەکان: {evaluation.matchedWords} لە {evaluation.totalWords}
            </p>
          </div>
        )}

        {/* Manual Arabic Pronunciation Check Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualInput.trim()) return;
            evaluateTranscript(manualInput.trim());
          }}
          className="pt-4 border-t border-slate-100 space-y-2"
        >
          <label htmlFor="manual-speaking-input" className="block text-xs font-medium text-slate-600">
            یان بە کیبۆردی عەرەبی ڕستەکە بنووسەرەوە بۆ پشکنینی خێرا:
          </label>
          <div className="flex gap-2">
            <input
              id="manual-speaking-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder={targetPhrase}
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm arabic-text"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>پشکنین</span>
            </button>
          </div>
        </form>
      </section>

      {/* Phrase Picker */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 max-h-[560px] overflow-y-auto divide-y divide-slate-100">
        <h3 className="text-sm font-bold text-slate-900 pb-3 px-1">هەڵبژاردنی ڕستە</h3>
        {sentences.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedIdx(idx);
              setEvaluation(null);
              setSpokenText('');
            }}
            className={`w-full text-right py-3 px-2.5 rounded-xl transition-colors flex flex-col gap-1 ${
              currentItem.id === item.id ? 'bg-[#0D7A5F]/10' : 'hover:bg-slate-50'
            }`}
          >
            <span className="text-sm font-semibold text-slate-900 arabic-text">
              {dialectMode === 'iraqi' ? item.iraqiArabic : item.msaArabic}
            </span>
            <span className="text-xs text-[#0D7A5F]">{item.kurdish}</span>
          </button>
        ))}
      </aside>
    </div>
  );
};
