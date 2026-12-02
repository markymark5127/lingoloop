"use client";
/**
 * Speech output: server TTS (OpenAI) when available, otherwise the browser's voice for the
 * language being learned (Spanish or Japanese, detected from the text's script).
 * Speech input: browser SpeechRecognition when available, otherwise record + server transcription.
 */
import { TARGET_INFO, displayText, langOfText, type TargetLang } from "@/lib/lang";

let target: TargetLang = "es";
/** Set by TargetProvider: the language speech recognition listens for. */
export function setSpeechTarget(lang: TargetLang) {
  target = lang;
}

const cache = new Map<string, string>();
let serverTts: boolean | null = null;
let current: HTMLAudioElement | null = null;

export function stopSpeaking() {
  current?.pause();
  current = null;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

function voiceFor(lang: TargetLang): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices();
  const tag = TARGET_INFO[lang].bcp47;
  return voices.find((v) => v.lang === tag) ?? voices.find((v) => v.lang.replace("_", "-").startsWith(lang));
}

/** Report playback progress (0–1) to `onProgress` until `done` resolves. */
function track(done: Promise<void>, onProgress: ((f: number) => void) | undefined, position: () => number) {
  if (!onProgress) return done;
  let raf = 0;
  const tick = () => {
    onProgress(Math.min(1, Math.max(0, position())));
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return done.finally(() => {
    cancelAnimationFrame(raf);
    onProgress(1);
  });
}

function browserSpeak(text: string, rate: number, lang: TargetLang, onProgress?: (f: number) => void): Promise<void> {
  // The browser voice gives no reliable timing, so progress is estimated from the text length.
  const started = performance.now();
  const estimate = (400 + [...text].length * (lang === "ja" ? 170 : 75)) / rate;
  return track(browserUtter(text, rate, lang), onProgress, () => (performance.now() - started) / estimate);
}

function browserUtter(text: string, rate: number, lang: TargetLang): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === "undefined") return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TARGET_INFO[lang].bcp47;
    const v = voiceFor(lang);
    if (v) u.voice = v;
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
    // Safety: some engines never fire onend.
    setTimeout(resolve, 1500 + text.length * 120 / rate);
  });
}

export interface SpeakOptions {
  rate?: number;
  lang?: TargetLang;
  /** Japanese single word: ask the server voice for this dictionary pitch accent */
  pitch?: { reading: string; accent: number };
  /** playback progress 0–1 (e.g. to light up morae on a pitch contour as they're spoken) */
  onProgress?: (fraction: number) => void;
}

export async function speak(raw: string, opts: SpeakOptions = {}): Promise<void> {
  stopSpeaking();
  const rate = opts.rate ?? 0.95;
  const lang = opts.lang ?? langOfText(raw);
  const text = displayText(raw);
  const pitch = lang === "ja" ? opts.pitch : undefined;
  if (serverTts !== false) {
    try {
      const key = `${lang}|${text}${pitch ? `|${pitch.reading}:${pitch.accent}` : ""}`;
      let url = cache.get(key);
      if (!url) {
        const res = await fetch("/api/audio/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang, ...(pitch ? { pitch } : {}) }) });
        if (res.status === 204) {
          serverTts = false;
          return browserSpeak(text, rate, lang, opts.onProgress);
        }
        if (!res.ok) throw new Error("tts failed");
        serverTts = true;
        url = URL.createObjectURL(await res.blob());
        cache.set(key, url);
      }
      const audio = new Audio(url);
      audio.playbackRate = rate;
      current = audio;
      const done = new Promise<void>((resolve) => {
        audio.onended = () => resolve();
        audio.onerror = () => resolve();
        audio.play().catch(() => resolve());
      });
      await track(done, opts.onProgress, () => (audio.duration ? audio.currentTime / audio.duration : 0));
      return;
    } catch {
      /* fall through */
    }
  }
  return browserSpeak(text, rate, lang, opts.onProgress);
}

// ---------------------------------------------------------------- input
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

// The Web Speech recognition API isn't in TypeScript's DOM types yet, and Chrome/Safari only ship
// the prefixed constructor.
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}

export function browserRecognitionAvailable() {
  if (typeof window === "undefined") return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function createRecognizer(onText: (text: string, final: boolean) => void, onEnd: (error?: string) => void) {
  const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = TARGET_INFO[target].bcp47;
  r.interimResults = true;
  r.continuous = false;
  r.onresult = (e) => {
    let text = "";
    let final = false;
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      final = e.results[i].isFinal;
    }
    onText(text, final);
  };
  r.onerror = (e) => onEnd(e.error);
  r.onend = () => onEnd();
  return r;
}

/** Record from the microphone and send to /api/audio/transcribe. */
export async function recordAndTranscribe(maxMs = 15000, signal?: AbortSignal): Promise<string> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const done = new Promise<void>((resolve) => (rec.onstop = () => resolve()));
  rec.start();
  const timer = setTimeout(() => rec.state !== "inactive" && rec.stop(), maxMs);
  signal?.addEventListener("abort", () => rec.state !== "inactive" && rec.stop());
  await done;
  clearTimeout(timer);
  stream.getTracks().forEach((t) => t.stop());
  const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
  const form = new FormData();
  form.append("audio", new File([blob], "speech.webm", { type: blob.type }));
  const res = await fetch("/api/audio/transcribe", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Transcription failed");
  return data.text as string;
}
