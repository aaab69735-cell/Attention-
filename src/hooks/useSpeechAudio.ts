import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechLang = 'ar' | 'ckb';

export function useSpeechAudio() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [rate, setRate] = useState<number>(1);
  const [audioSource, setAudioSource] = useState<'server' | 'browser' | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlCacheRef = useRef<Map<string, string>>(new Map());
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setPlayingKey(null);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      urlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlCacheRef.current.clear();
    };
  }, [stop]);

  const speakWithBrowserFallback = useCallback(
    (text: string, lang: SpeechLang, playbackRate: number, key: string): Promise<void> => {
      return new Promise((resolve) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          setIsPlaying(false);
          setPlayingKey(null);
          resolve();
          return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();

        if (lang === 'ar') {
          utterance.lang = 'ar-IQ';
          const arVoice =
            voices.find((v) => v.lang.startsWith('ar-IQ')) ||
            voices.find((v) => v.lang.startsWith('ar'));
          if (arVoice) utterance.voice = arVoice;
        } else {
          utterance.lang = 'ckb-IQ';
          const kuVoice =
            voices.find((v) => v.lang.startsWith('ckb') || v.lang.startsWith('ku')) ||
            voices.find((v) => v.lang.startsWith('fa') || v.lang.startsWith('ar'));
          if (kuVoice) utterance.voice = kuVoice;
        }

        utterance.rate = playbackRate;
        utterance.onend = () => {
          setIsPlaying(false);
          setPlayingKey(null);
          resolve();
        };
        utterance.onerror = () => {
          setIsPlaying(false);
          setPlayingKey(null);
          resolve();
        };
        setAudioSource('browser');
        window.speechSynthesis.speak(utterance);
      });
    },
    []
  );

  const speak = useCallback(
    async (text: string, lang: SpeechLang = 'ar', customKey?: string, overrideRate?: number) => {
      const clean = text.trim();
      if (!clean) return;
      const key = customKey ?? `${lang}:${clean}`;
      const playbackRate = overrideRate ?? rate;

      if (isPlaying && playingKey === key) {
        stop();
        return;
      }

      stop();
      setIsPlaying(true);
      setPlayingKey(key);

      const cacheKey = `${lang}:${clean}`;
      let objectUrl = urlCacheRef.current.get(cacheKey);

      try {
        if (!objectUrl) {
          const controller = new AbortController();
          abortRef.current = controller;
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: clean, lang }),
            signal: controller.signal,
          });
          if (res.ok) {
            const payload = (await res.json()) as { audioBase64?: string };
            if (payload.audioBase64) {
              const binary = atob(payload.audioBase64);
              const bytes = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
              }
              const blob = new Blob([bytes], { type: 'audio/wav' });
              objectUrl = URL.createObjectURL(blob);
              urlCacheRef.current.set(cacheKey, objectUrl);
            }
          }
        }

        if (objectUrl) {
          await new Promise<void>((resolve) => {
            const audio = new Audio(objectUrl);
            audio.playbackRate = playbackRate;
            audioRef.current = audio;
            setAudioSource('server');
            audio.onended = () => {
              setIsPlaying(false);
              setPlayingKey(null);
              audioRef.current = null;
              resolve();
            };
            audio.onerror = () => {
              audioRef.current = null;
              resolve();
            };
            audio.play().catch(() => {
              audioRef.current = null;
              resolve();
            });
          });
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }

      await speakWithBrowserFallback(clean, lang, playbackRate, key);
    },
    [isPlaying, playingKey, rate, speakWithBrowserFallback, stop]
  );

  return {
    isPlaying,
    playingKey,
    rate,
    setRate,
    audioSource,
    speak,
    stop,
  };
}
