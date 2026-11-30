/**
 * Closed captions for generated videos.
 *
 * - `buildVtt`: the WebVTT caption track. Japanese cues carry furigana as WebVTT <ruby> markup, so
 *   native players (fullscreen, Picture-in-Picture, screen readers) show readings too.
 * - `captionProblems`: what a Japanese video needs before it's marked ready: a kana reading per
 *   line with the same word breaks, and pitch annotations lined up with the words.
 * - `captionMatch`: how closely what was actually spoken (a transcript of the clip) matches the
 *   caption line. Used to catch AI on-camera speech that drifted from the script.
 */
import { displayText, hasKanji, isJapaneseText, toHiragana, type TargetLang } from "@/lib/lang";

export interface CaptionScene {
  text: string;
  reading?: string;
  pitch?: (number | null)[];
}

function vttTime(s: number) {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(r).padStart(3, "0")}`;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const words = (s: string) => s.trim().split(/\s+/);

/** Caption text for one line: Japanese words containing kanji get <ruby>word<rt>kana</rt></ruby>. */
export function cueText(scene: CaptionScene, lang: TargetLang): string {
  if (lang !== "ja" || !scene.reading) return esc(displayText(scene.text));
  const ws = words(scene.text);
  const rs = words(scene.reading);
  if (ws.length !== rs.length) return esc(displayText(scene.text));
  // Join like displayText: no spaces, except between two Latin/number words.
  return ws
    .map((w, i) => {
      const out = hasKanji(w) ? `<ruby>${esc(w)}<rt>${esc(rs[i])}</rt></ruby>` : esc(w);
      const gap = i > 0 && /[A-Za-z0-9]$/.test(ws[i - 1]) && /^[A-Za-z0-9]/.test(w) ? " " : "";
      return gap + out;
    })
    .join("");
}

export function buildVtt(scenes: CaptionScene[], timings: { start: number; end: number }[], lang: TargetLang): string {
  return (
    "WEBVTT\n\n" +
    scenes.map((s, i) => `${i + 1}\n${vttTime(timings[i].start / 1000)} --> ${vttTime(timings[i].end / 1000)}\n${cueText(s, lang)}\n`).join("\n")
  );
}

/** Problems that keep a Japanese video's captions from being complete (empty = OK). */
export function captionProblems(scenes: CaptionScene[], lang: TargetLang): string[] {
  if (lang !== "ja") return [];
  const out: string[] = [];
  scenes.forEach((s, i) => {
    const n = words(s.text).length;
    if (!isJapaneseText(s.text)) out.push(`scene ${i + 1}: caption isn't Japanese`);
    if (!s.reading) out.push(`scene ${i + 1}: missing kana reading`);
    else {
      if (words(s.reading).length !== n) out.push(`scene ${i + 1}: reading doesn't line up with the caption's words`);
      if (hasKanji(s.reading)) out.push(`scene ${i + 1}: reading contains kanji`);
    }
    if (!s.pitch) out.push(`scene ${i + 1}: missing pitch accent annotation`);
    else if (s.pitch.length !== n) out.push(`scene ${i + 1}: pitch accents don't line up with the caption's words`);
  });
  return out;
}

// ---------------------------------------------------------------- spoken vs. caption
function normalize(s: string, lang: TargetLang): string {
  const base = displayText(s).toLowerCase().normalize("NFKC");
  if (lang === "ja") return toHiragana(base.replace(/[^\p{L}\p{N}]/gu, ""));
  return base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

function levenshtein(a: string, b: string): number {
  const A = [...a];
  const B = [...b];
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    for (let j = 1; j <= B.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[B.length];
}

const ratio = (a: string, b: string) => {
  const len = Math.max([...a].length, [...b].length);
  return len ? 1 - levenshtein(a, b) / len : 1;
};

/**
 * Similarity (0–1) between a caption line and a transcript of what was heard. Japanese compares
 * both the written line and its kana reading (a transcriber may write a word in kanji or kana),
 * keeping the better score.
 */
export function captionMatch(scene: CaptionScene, heard: string, lang: TargetLang): number {
  const h = normalize(heard, lang);
  const scores = [ratio(normalize(scene.text, lang), h)];
  if (lang === "ja" && scene.reading) scores.push(ratio(normalize(scene.reading, lang), h));
  return Math.round(Math.max(...scores) * 100) / 100;
}

/** Minimum captionMatch score to accept a clip's speech as matching its caption. */
export const captionMatchMin = () => Number(process.env.CAPTION_MATCH_MIN ?? 0.6);
