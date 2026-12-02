/**
 * Japanese pitch accent (Tokyo standard) from a dictionary, for captions and word audio.
 *
 * Source data: Kanjium's accents.txt (CC BY-SA 4.0, see scripts/import-pitch-dict.ts), imported into
 * the `pitch_accents` table. An accent is the downstep mora position: 0 = heiban (flat, no drop),
 * 1 = atamadaka, n = morae count → odaka, anything between → nakadaka.
 *
 * Dictionaries hold dictionary forms only. Conjugated forms change accent, so a conjugated chunk
 * only gets an accent from a rule that is reliable for every verb (polite 〜ます forms), never by
 * guessing from the dictionary form.
 */
import { morae, pitchPattern } from "@/lib/engine/games";
import { toHiragana } from "@/lib/lang";

export { morae, pitchPattern };

export interface PitchEntry {
  word: string;
  /** kana reading (for kana-only words: the word itself) */
  reading: string;
  /** most common first */
  accents: number[];
}

/**
 * One line of Kanjium accents.txt: `word<TAB>reading<TAB>accents`. The reading is empty for
 * kana-only words; accents are comma-separated and sometimes tagged by part of speech
 * ("(副)1,(形動)0") — the tags are dropped and the numbers kept, most common first.
 */
export function parseKanjiumLine(line: string): PitchEntry | null {
  const [word, reading, raw] = line.replace(/\r$/, "").split("\t");
  if (!word || raw === undefined) return null;
  const accents = [...new Set((raw.replace(/\([^)]*\)/g, ",").match(/\d+/g) ?? []).map(Number))].filter((n) => n <= 12);
  if (!accents.length) return null;
  return { word: word.trim(), reading: (reading || word).trim(), accents };
}

/** Lookup key: surface + reading in hiragana (so カタカナ readings match). */
export const pitchKey = (word: string, reading: string) => `${word}|${toHiragana(reading)}`;

const KANA_ONLY = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;
export const isKanaOnly = (s: string) => KANA_ONLY.test(s);

/** In-memory index over dictionary entries: by (word, reading), by word, and by reading. */
export class PitchDict {
  private byKey = new Map<string, number[]>();
  private byWord = new Map<string, number[][]>();
  private byReading = new Map<string, number[][]>();
  constructor(entries: PitchEntry[] = []) {
    for (const e of entries) this.add(e);
  }
  add(e: PitchEntry) {
    this.byKey.set(pitchKey(e.word, e.reading), e.accents);
    const list = this.byWord.get(e.word) ?? [];
    list.push(e.accents);
    this.byWord.set(e.word, list);
    const r = toHiragana(e.reading);
    const byR = this.byReading.get(r) ?? [];
    byR.push(e.accents);
    this.byReading.set(r, byR);
  }
  get size() {
    return this.byKey.size;
  }
  /** All known accents for a word with this reading (reading optional when the word is unambiguous). */
  lookup(word: string, reading?: string | null): number[] | null {
    if (reading) {
      const hit = this.byKey.get(pitchKey(word, reading));
      if (hit) return hit;
    }
    const all = this.byWord.get(word);
    // Without a matching reading, only trust a word with a single dictionary reading (e.g. 学校,
    // not 端 which has はし/はた/はじ…).
    if (all?.length === 1) return all[0];
    // A word written in kana that the dictionary lists under kanji (りんご → 林檎): accept it only
    // when every word with that reading has the same accent (ある → 有る/在る), never for
    // homophones that differ (はし → 箸¹/橋²/端⁰).
    if (isKanaOnly(word)) {
      const same = this.byReading.get(toHiragana(reading || word));
      if (same?.length && same.every((a) => a[0] === same[0][0])) return [same[0][0]];
    }
    return null;
  }
}

/** Separate particles and the copula: their pitch follows the preceding word, so no own accent. */
const PARTICLES = new Set(["は", "が", "を", "に", "で", "と", "も", "へ", "の", "ん", "か", "ね", "よ", "な", "や", "わ", "ぞ", "さ", "から", "まで", "より", "けど", "って", "だ", "し", "て", "ば", "かな", "よね", "じゃん"]);
const strip = (s: string) => s.replace(/[^\p{L}\p{N}ー]/gu, "");

/**
 * Polite verb endings carry the accent on the same mora for every verb, so a conjugated chunk can
 * be annotated without knowing its dictionary form: 食べま\す, 食べま\した, 食べませ\ん,
 * 食べませ\んでした, 食べましょ\う.
 */
const POLITE: [RegExp, string][] = [
  [/ませんでした$/, "せ"],
  [/ましょう$/, "しょ"],
  [/ました$/, "ま"],
  [/ません$/, "せ"],
  [/ます$/, "ま"],
];
function politeAccent(reading: string): number | null {
  const h = toHiragana(reading);
  for (const [re, mora] of POLITE) {
    const m = h.match(re);
    if (!m || m.index === undefined || m.index === 0) continue;
    const before = morae(h.slice(0, m.index)).length;
    const tail = morae(h.slice(m.index));
    const at = tail.indexOf(mora);
    if (at >= 0) return before + at + 1;
  }
  return null;
}

/**
 * Accent for one word-spaced chunk of a Japanese line (null = particle, punctuation or unknown).
 * `reading` is the chunk's kana from the line's parallel reading.
 */
export function chunkAccent(surface: string, reading: string | null | undefined, dict: PitchDict): number | null {
  const s = strip(surface);
  const r = reading ? strip(reading) : "";
  if (!s || PARTICLES.has(s)) return null;
  const hits = dict.lookup(s, r || (isKanaOnly(s) ? s : null));
  if (hits?.length) return validFor(hits[0], r || s);
  // Attributive な-adjective (ふしぎな, 静かな): な behaves like a particle after the stem.
  if (s.length > 1 && s.endsWith("な") && (!r || r.endsWith("な"))) {
    const stem = dict.lookup(s.slice(0, -1), r ? r.slice(0, -1) : isKanaOnly(s) ? s.slice(0, -1) : null);
    if (stem?.length) return validFor(stem[0], r || s);
  }
  if (r) {
    const polite = politeAccent(r);
    if (polite !== null) return validFor(polite, r);
  }
  return null;
}

const validFor = (accent: number, reading: string) => (accent <= morae(toHiragana(reading)).length ? accent : null);

/** Per-chunk accents for a word-spaced line and its reading (null where unknown). */
export function annotateLine(text: string, reading: string | null | undefined, dict: PitchDict): (number | null)[] {
  const chunks = text.trim().split(/\s+/);
  const rs = reading?.trim().split(/\s+/);
  const aligned = rs && rs.length === chunks.length ? rs : null;
  return chunks.map((c, i) => chunkAccent(c, aligned?.[i], dict));
}

/** Chunks that should have an accent (not particles / punctuation). */
export function contentChunks(text: string): number {
  return text.trim().split(/\s+/).filter((c) => {
    const s = strip(c);
    return s && !PARTICLES.has(s);
  }).length;
}

/** Every (surface, reading) candidate in a line, to fetch the dictionary rows it needs in one query. */
export function lookupCandidates(text: string, reading?: string | null): { words: string[] } {
  const chunks = text.trim().split(/\s+/).map(strip);
  const rs = reading?.trim().split(/\s+/).map(strip) ?? [];
  return { words: [...new Set([...chunks, ...rs].filter((w) => w && !PARTICLES.has(w)))] };
}

export type AccentName = "heiban" | "atamadaka" | "nakadaka" | "odaka";
export function accentName(reading: string, accent: number): AccentName {
  const n = morae(toHiragana(reading)).length;
  return accent === 0 ? "heiban" : accent === 1 ? "atamadaka" : accent >= n ? "odaka" : "nakadaka";
}

/** High (1) / low (0) per mora of `reading`, without the trailing particle. */
export function moraPitch(reading: string, accent: number): { mora: string; high: boolean; drop: boolean }[] {
  const m = morae(reading);
  const p = pitchPattern(m.length, accent);
  return m.map((mora, i) => ({ mora, high: p[i] === 1, drop: p[i] === 1 && p[i + 1] === 0 }));
}

/** "は↓し" style plain-text notation, for prompts and accessibility labels. */
export function accentNotation(reading: string, accent: number): string {
  return moraPitch(reading, accent)
    .map((x) => `${x.mora}${x.drop ? "↓" : ""}`)
    .join("");
}
