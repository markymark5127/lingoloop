/**
 * Video renderer: script -> narration audio + scene frames -> 9:16 MP4 + WebVTT captions.
 *
 * - Narration: OpenAI TTS when configured, otherwise espeak-ng (local, offline).
 * - Frames: scene cards rendered as HTML in headless Chromium (Playwright) at 1080x1920, or — with
 *   VIDEO_VISUALS=imagine — one Grok Imagine 9:16 clip per scene (see ./imagine.ts).
 * - Composition: ffmpeg with a slow Ken Burns zoom per scene, concatenated with audio.
 * Exact per-scene timings come from the measured audio, so captions sync precisely.
 * - Captions: WebVTT (Japanese with furigana). When characters speak on camera, each clip's audio is
 *   transcribed and compared with its caption; a clip that still doesn't match after regenerating
 *   gets a TTS voice-over instead, so what learners hear is always what the captions say.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, type Browser } from "@playwright/test";
import type { VideoBody } from "../src/lib/content/schemas";
import type { AIProvider } from "../src/lib/ai/types";
import type { Db } from "../src/lib/supabase/types";
import { cachedSpeak } from "../src/lib/ai/tts-cache";
import { TARGET_INFO, collapse, displayText, type TargetLang } from "../src/lib/lang";
import { generateCleanClip, imagineEnabled, imagineVoice, planShots, speakingSeconds, type CleanClip, type SpeechCheck } from "./imagine";
import { buildVtt, captionMatch, captionMatchMin } from "../src/lib/content/captions";
import { errorMessage } from "../src/lib/errors";

const run = promisify(execFile);
const W = 1080;
const H = 1920;
const FPS = 30;
const PAD = 0.45; // seconds of breathing room after each line

const BACKGROUNDS: Record<string, [string, string]> = {
  sunset: ["#ff7e5f", "#feb47b"],
  ocean: ["#2193b0", "#6dd5ed"],
  forest: ["#134e5e", "#71b280"],
  night: ["#0f2027", "#2c5364"],
  candy: ["#ee9ca7", "#ffdde1"],
  desert: ["#c94b4b", "#f0a868"],
  city: ["#373b44", "#4286f4"],
  space: ["#000428", "#004e92"],
};

let browser: Browser | null = null;
async function getBrowser() {
  if (!browser) browser = await chromium.launch();
  return browser;
}
export async function closeBrowser() {
  await browser?.close();
  browser = null;
}

function sceneHtml(scene: VideoBody["scenes"][number], title: string, index: number, total: number, lang: TargetLang) {
  const [a, b] = BACKGROUNDS[scene.bg] ?? BACKGROUNDS.sunset;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{margin:0;box-sizing:border-box}
  body{width:${W}px;height:${H}px;overflow:hidden;font-family:"Noto Sans","Noto Sans CJK JP","DejaVu Sans",sans-serif;
    background:radial-gradient(circle at 30% 20%, rgba(255,255,255,.35), transparent 45%), linear-gradient(160deg, ${a}, ${b});
    display:flex;flex-direction:column;align-items:center;color:white}
  .top{margin-top:120px;font-size:38px;font-weight:700;letter-spacing:.08em;opacity:.85;text-transform:uppercase}
  .title{margin-top:18px;font-size:64px;font-weight:800;text-align:center;padding:0 80px;text-shadow:0 4px 24px rgba(0,0,0,.25)}
  .emoji{flex:1;display:flex;align-items:center;justify-content:center;font-size:${scene.emoji.length > 3 ? 300 : 420}px;
    font-family:"Noto Color Emoji",sans-serif;filter:drop-shadow(0 30px 40px rgba(0,0,0,.3))}
  .dots{display:flex;gap:14px;margin-bottom:560px}
  .dot{width:18px;height:18px;border-radius:9px;background:rgba(255,255,255,.4)}
  .dot.on{background:white;width:48px}
  </style></head><body>
  <div class="top">LingoLoop · ${TARGET_INFO[lang].endonym}</div>
  <div class="title">${esc(title)}</div>
  <div class="emoji">${esc(scene.emoji)}</div>
  <div class="dots">${Array.from({ length: total }, (_, i) => `<div class="dot ${i === index ? "on" : ""}"></div>`).join("")}</div>
  </body></html>`;
}

const FIT = `scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=${FPS},format=yuv420p`;
/**
 * H.264 Constrained Baseline: some browsers (e.g. Firefox on Linux using OpenH264) can only decode
 * Baseline and play High-profile video as audio over a frozen first frame. Baseline plays everywhere.
 */
const H264 = ["-c:v", "libx264", "-profile:v", "baseline", "-level", "3.1", "-preset", "veryfast", "-crf", "23"];
const ENC = [...H264, "-c:a", "aac", "-b:a", "128k", "-ac", "2"];

async function hasAudio(file: string) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", file]);
  return stdout.trim().length > 0;
}

/** Loop `video` to `seconds`, fit it to 720x1280, and lay `audio` over it (clip sound kept quiet underneath). */
async function voiceOver(video: string, audio: string, seconds: number, out: string, keepClipSound: boolean) {
  const mix = keepClipSound
    ? `[0:a]volume=0.15,aresample=44100[bg];[1:a]aresample=44100,apad=pad_dur=${PAD}[vo];[vo][bg]amix=inputs=2:duration=first:normalize=0[a]`
    : `[1:a]aresample=44100,apad=pad_dur=${PAD}[a]`;
  await run("ffmpeg", ["-y", "-loglevel", "error", "-stream_loop", "-1", "-i", video, "-i", audio, "-filter_complex", `[0:v]${FIT}[v];${mix}`, "-map", "[v]", "-map", "[a]", "-t", seconds.toFixed(3), ...ENC, out]);
}

async function probeDuration(file: string) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
  return parseFloat(stdout.trim());
}

async function narrate(ai: AIProvider, scene: { text: string; reading?: string }, lang: TargetLang, outBase: string, db?: Db): Promise<string> {
  const text = displayText(scene.text);
  try {
    // Reuse narration across videos/users: the same sentence is only ever synthesized once.
    const mp3 = db ? (await cachedSpeak(db, ai, text, lang))?.audio : await ai.speak(text, lang);
    if (mp3) {
      const f = outBase + ".mp3";
      await writeFile(f, mp3);
      return f;
    }
  } catch (e) {
    console.warn("[render] AI TTS failed, falling back to espeak-ng:", errorMessage(e));
  }
  const f = outBase + ".wav";
  // espeak-ng can't read kanji reliably, so Japanese is narrated from its kana reading.
  const spoken = lang === "ja" && scene.reading ? collapse(scene.reading) : text;
  await run("espeak-ng", ["-v", TARGET_INFO[lang].espeak, "-s", lang === "ja" ? "150" : "135", "-p", "45", "-w", f, spoken]);
  return f;
}

/** Transcribe a clip's audio and score it against the caption line (null when no transcriber). */
async function checkSpeech(ai: AIProvider, file: string, scene: { text: string; reading?: string }, lang: TargetLang): Promise<SpeechCheck> {
  if (ai.name === "offline" || !(await hasAudio(file))) return { ok: null };
  const mp3 = `${file}.speech.mp3`;
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", mp3]);
  try {
    const heard = await ai.transcribe(new File([await readFile(mp3)], "clip.mp3", { type: "audio/mpeg" }), lang);
    if (heard === null) return { ok: null };
    const score = captionMatch(scene, heard, lang);
    return { ok: score >= captionMatchMin(), score, heard };
  } finally {
    await rm(mp3, { force: true });
  }
}

/** Per-scene caption quality, stored with the video's media metadata. */
export type CaptionQa = {
  scene: number;
  /** spoken-vs-caption similarity (on-camera speech only) */
  speechScore?: number;
  heard?: string;
  /** the clip's own speech didn't match, so the line was re-voiced with TTS */
  revoiced?: boolean;
  /** burned-in text the app's caption box may not cover */
  overlay?: { where?: string; text?: string };
  attempts?: number;
};

const qaFor = (scene: number, c: CleanClip, revoiced = false): CaptionQa => ({
  scene,
  ...(c.speech.score !== undefined ? { speechScore: c.speech.score, heard: c.speech.heard } : {}),
  ...(revoiced ? { revoiced } : {}),
  ...(c.overlay.overlay ? { overlay: { where: c.overlay.where, text: c.overlay.text } } : {}),
  attempts: c.attempts,
});

export interface RenderResult {
  video: Buffer;
  poster: Buffer;
  vtt: string;
  timings: { start: number; end: number }[];
  durationMs: number;
  narration: "openai" | "espeak-ng" | "imagine";
  visuals: "imagine" | "cards";
  captions: CaptionQa[];
}

export async function renderVideo(ai: AIProvider, title: string, body: VideoBody, onProgress?: (p: number) => Promise<void>, db?: Db, lang: TargetLang = "es", genre?: string): Promise<RenderResult> {
  const dir = await mkdtemp(path.join(tmpdir(), "lingoloop-"));
  try {
    const clips: string[] = [];
    const timings: { start: number; end: number }[] = [];
    const audios: string[] = [];
    const sceneDurs: number[] = [];
    let t = 0;
    let narration: RenderResult["narration"] = "espeak-ng";
    const n = body.scenes.length;
    const imagine = imagineEnabled();
    const speaking = imagineVoice();
    let posterSource = "";
    const captions: CaptionQa[] = [];

    if (speaking) {
      // Characters speak the lines on camera: Grok Imagine's own lip-synced audio, no voice-over.
      // Each clip's real length sets the scene (and caption) timing.
      narration = "imagine";
      const lines = body.scenes.map((sc) => displayText(sc.text));
      const prompts = await planShots(title, body.scenes.map((sc, i) => ({ line: lines[i], translation: sc.translation, emoji: sc.emoji })), { speaking: true, language: lang, genre });
      await onProgress?.(15);
      let finished = 0;
      const results = await Promise.all(
        prompts.map(async (prompt, i) => {
          const f = path.join(dir, `g${i}.mp4`);
          const scene = body.scenes[i];
          const r = await generateCleanClip(prompt, speakingSeconds(lines[i], lang), f, { line: scene, language: lang, verifySpeech: (file) => checkSpeech(ai, file, scene, lang) });
          await onProgress?.(15 + Math.round((++finished / n) * 70));
          return { f, r };
        }),
      );
      const raw = results.map((x) => x.f);
      for (let i = 0; i < n; i++) {
        const clip = path.join(dir, `c${i}.mp4`);
        const dur = await probeDuration(raw[i]);
        const { r } = results[i];
        if (r.speech.ok === false) {
          // The character said something other than the caption, even after regenerating: keep
          // the picture, replace the speech with TTS of the exact caption line.
          console.warn(`[render] scene ${i + 1}: speech still doesn't match its caption (score ${r.speech.score}); re-voicing with TTS`);
          const audio = await narrate(ai, body.scenes[i], lang, path.join(dir, `a${i}`), db);
          await voiceOver(raw[i], audio, Math.max(dur, (await probeDuration(audio)) + PAD), clip, false);
          captions.push(qaFor(i, r, true));
        } else if (await hasAudio(raw[i])) {
          captions.push(qaFor(i, r));
          await run("ffmpeg", ["-y", "-loglevel", "error", "-i", raw[i], "-filter_complex", `[0:v]${FIT}[v];[0:a]aresample=44100[a]`, "-map", "[v]", "-map", "[a]", "-t", dur.toFixed(3), ...ENC, clip]);
        } else {
          // Rare: a clip without sound. Voice that line with TTS so the scene isn't silent.
          const audio = await narrate(ai, body.scenes[i], lang, path.join(dir, `a${i}`), db);
          await voiceOver(raw[i], audio, Math.max(dur, (await probeDuration(audio)) + PAD), clip, false);
          captions.push(qaFor(i, r, true));
        }
        const len = await probeDuration(clip);
        timings.push({ start: Math.round(t * 1000), end: Math.round((t + Math.max(0.5, len - 0.2)) * 1000) });
        t += len;
        clips.push(clip);
      }
      posterSource = path.join(dir, "poster-src.png");
      await run("ffmpeg", ["-y", "-loglevel", "error", "-ss", "0.8", "-i", clips[0], "-frames:v", "1", posterSource]);
      await onProgress?.(90);
    } else {
      // 1. Narration decides every scene's length (and so the caption timings).
      for (let i = 0; i < n; i++) {
        const audio = await narrate(ai, body.scenes[i], lang, path.join(dir, `a${i}`), db);
        if (audio.endsWith(".mp3")) narration = "openai";
        const dur = await probeDuration(audio);
        audios.push(audio);
        sceneDurs.push(dur + PAD);
        timings.push({ start: Math.round(t * 1000), end: Math.round((t + dur) * 1000) });
        t += dur + PAD;
      }
      await onProgress?.(15);
    }

    // 2. Visuals for voice-over modes: Grok Imagine clips (in parallel) or emoji scene cards.
    if (speaking) {
      // visuals + audio already done above
    } else if (imagine) {
      const prompts = await planShots(title, body.scenes.map((sc) => ({ line: displayText(sc.text), translation: sc.translation, emoji: sc.emoji })));
      await onProgress?.(25);
      let finished = 0;
      const raw = await Promise.all(
        prompts.map(async (prompt, i) => {
          const f = path.join(dir, `g${i}.mp4`);
          // TTS voice-over: the audio is the caption line by construction, so only check the picture.
          const r = await generateCleanClip(prompt, sceneDurs[i], f, { line: body.scenes[i], language: lang });
          captions[i] = qaFor(i, r);
          await onProgress?.(25 + Math.round((++finished / n) * 55));
          return f;
        }),
      );
      for (let i = 0; i < n; i++) {
        const clip = path.join(dir, `c${i}.mp4`);
        await voiceOver(raw[i], audios[i], sceneDurs[i], clip, await hasAudio(raw[i]));
        clips.push(clip);
      }
      posterSource = path.join(dir, "poster-src.png");
      await run("ffmpeg", ["-y", "-loglevel", "error", "-ss", "0.5", "-i", clips[0], "-frames:v", "1", posterSource]);
      await onProgress?.(90);
    } else {
      const b = await getBrowser();
      const page = await b.newPage({ viewport: { width: W, height: H } });
      for (let i = 0; i < n; i++) {
        const sceneDur = sceneDurs[i];
        await page.setContent(sceneHtml(body.scenes[i], title, i, n, lang), { waitUntil: "load" });
        const png = path.join(dir, `f${i}.png`);
        await page.screenshot({ path: png });

        const frames = Math.ceil(sceneDur * FPS);
        const clip = path.join(dir, `c${i}.mp4`);
        await run("ffmpeg", [
          "-y", "-loglevel", "error",
          "-loop", "1", "-i", png,
          "-i", audios[i],
          "-filter_complex",
          `[0:v]scale=${W * 1.1}:${H * 1.1},zoompan=z='min(zoom+0.0007,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=720x1280:fps=${FPS},format=yuv420p[v];` +
            `[1:a]aresample=44100,apad=pad_dur=${PAD}[a]`,
          "-map", "[v]", "-map", "[a]",
          "-t", sceneDur.toFixed(3),
          ...ENC,
          clip,
        ]);
        clips.push(clip);
        await onProgress?.(15 + Math.round(((i + 1) / n) * 75));
      }
      await page.close();
      posterSource = path.join(dir, "f0.png");
    }

    const list = path.join(dir, "list.txt");
    await writeFile(list, clips.map((c) => `file '${c}'`).join("\n"));
    const out = path.join(dir, "out.mp4");
    await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", out]);
    const posterPath = path.join(dir, "poster.jpg");
    await run("ffmpeg", ["-y", "-loglevel", "error", "-i", posterSource, "-vf", "scale=540:960", "-q:v", "4", posterPath]);

    const vtt = buildVtt(body.scenes, timings, lang);

    return {
      video: await readFile(out),
      poster: await readFile(posterPath),
      vtt,
      timings,
      durationMs: Math.round((await probeDuration(out)) * 1000),
      narration,
      visuals: imagine ? "imagine" : "cards",
      captions,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
