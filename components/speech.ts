"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ---------- Browser speech APIs (minimal typings) ---------- */

type RecognitionAlternative = { transcript: string };
type RecognitionResult = { isFinal: boolean; 0: RecognitionAlternative; length: number };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

export function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const RECOGNITION_ERRORS: Record<string, string> = {
  "not-allowed": "Microphone permission was denied. Allow it in the browser's site settings, or type instead.",
  "service-not-allowed": "Speech recognition is blocked in this browser. Please type instead.",
  "no-speech": "No speech was detected. Try again, closer to the microphone.",
  "audio-capture": "No microphone was found.",
  network: "Speech recognition needs a network connection in this browser. Please type instead.",
};

/** Dictation into a text field using the browser's speech recognition, if available. */
export function useDictation(onText: (text: string) => void, lang = "en-US") {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(getRecognitionCtor() !== null);
    return () => recognitionRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    setError(null);
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      let text = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) text += event.results[i][0].transcript;
      }
      if (text.trim()) onTextRef.current(text.trim());
    };
    recognition.onerror = (event) => setError(RECOGNITION_ERRORS[event.error] ?? `Speech recognition error: ${event.error}`);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("Speech recognition could not start.");
    }
  }, [lang]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, error, start, stop };
}

/* ---------- Speech synthesis ---------- */

// Kept in module scope: Chrome can drop the end event of an utterance that is garbage-collected.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
let currentUtterance: SpeechSynthesisUtterance | null = null;

function readVoicePreference(): string {
  try {
    return window.localStorage.getItem("speakwise.voice") ?? "";
  } catch {
    return "";
  }
}

export function englishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
}

/** The saved voice if available, otherwise a natural-sounding English voice. */
export function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = englishVoices();
  const saved = readVoicePreference();
  return (
    voices.find((v) => v.name === saved) ??
    voices.find((v) => /natural|neural|online/i.test(v.name) && /en-(US|GB|IN)/i.test(v.lang)) ??
    voices.find((v) => /google/i.test(v.name) && /en-(US|GB)/i.test(v.lang)) ??
    voices.find((v) => v.default) ??
    voices[0]
  );
}

/** List of English voices that updates when the browser finishes loading them. */
export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setVoices(englishVoices());
    update();
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  return voices;
}

function cleanForSpeech(text: string): string {
  return text.replace(/[*#_`>]/g, "").replace(/\s+/g, " ").trim();
}

/** Speaks text and resolves when finished (or immediately if speech is unavailable). */
export function speakAsync(text: string, rate: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) return resolve();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanForSpeech(text));
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "en-US";
    utterance.rate = rate;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  currentUtterance = null;
}

export function speak(text: string, rate: number) {
  void speakAsync(text, rate);
}

/* ---------- One spoken turn ---------- */

export type ListenHandle = { finish: () => void; cancel: () => void };

/**
 * Listens for one spoken turn. The turn ends after `silenceMs` without new
 * speech (so learners can pause to think), or when finish() is called.
 */
export function listenForTurn(options: {
  lang: string;
  silenceMs: number;
  onInterim: (text: string) => void;
  onDone: (text: string) => void;
  onError: (message: string, code: string) => void;
}): ListenHandle | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = options.lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  let finalText = "";
  let interimText = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancelled = false;
  let heardSomething = false;

  const armTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => recognition.stop(), options.silenceMs);
  };

  recognition.onresult = (event) => {
    interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += `${result[0].transcript} `;
      else interimText += result[0].transcript;
    }
    heardSomething = true;
    options.onInterim(`${finalText}${interimText}`.trim());
    armTimer();
  };
  recognition.onerror = (event) => {
    if (event.error === "no-speech" || event.error === "aborted") return;
    cancelled = true;
    options.onError(RECOGNITION_ERRORS[event.error] ?? `Speech recognition error: ${event.error}`, event.error);
  };
  recognition.onend = () => {
    clearTimeout(timer);
    if (!cancelled) options.onDone(heardSomething ? `${finalText}${interimText}`.trim() : "");
  };

  try {
    recognition.start();
  } catch {
    options.onError("Speech recognition could not start.", "start-failed");
    return null;
  }
  return {
    finish: () => recognition.stop(),
    cancel: () => {
      cancelled = true;
      clearTimeout(timer);
      recognition.abort();
    },
  };
}

/* ---------- Continuous transcription (Listen & Review) ---------- */

export type TranscriberHandle = { stop: () => void };

const FATAL_ERRORS = new Set(["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"]);

/**
 * Transcribes continuously until stop() is called. Browsers end recognition
 * sessions after a while, so it restarts automatically. Each finished
 * sentence is reported with its start and end time (ms since epoch).
 */
export function startTranscriber(options: {
  lang: string;
  onFinal: (text: string, start: number, end: number) => void;
  onInterim: (text: string) => void;
  onError: (message: string) => void;
}): TranscriberHandle | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;
  let running = true;
  let recognition: Recognition | null = null;
  let segmentStart: number | null = null;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;

  const begin = () => {
    if (!running) return;
    const rec = new Ctor();
    rec.lang = options.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const now = Date.now();
        if (segmentStart === null) segmentStart = now;
        if (result.isFinal) {
          const text = result[0].transcript.trim();
          if (text) options.onFinal(text, segmentStart, now);
          segmentStart = null;
        } else {
          interim += result[0].transcript;
        }
      }
      options.onInterim(interim.trim());
    };
    rec.onerror = (event) => {
      if (FATAL_ERRORS.has(event.error)) {
        running = false;
        options.onError(RECOGNITION_ERRORS[event.error] ?? `Speech recognition error: ${event.error}`);
      }
      // Other errors (no-speech, network blips, aborted) are followed by onend and a restart.
    };
    rec.onend = () => {
      options.onInterim("");
      segmentStart = null;
      if (running) restartTimer = setTimeout(begin, 250);
    };
    recognition = rec;
    try {
      rec.start();
    } catch {
      restartTimer = setTimeout(begin, 1000);
    }
  };

  begin();
  return {
    stop: () => {
      running = false;
      clearTimeout(restartTimer);
      recognition?.stop();
    },
  };
}
