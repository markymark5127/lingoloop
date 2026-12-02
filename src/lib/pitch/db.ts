/**
 * Pitch dictionary queries (works in the Next.js server and in the standalone worker).
 * The table is empty until `npm run pitch:import` runs; everything degrades to "no accent".
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PitchDict, annotateLine, contentChunks, isKanaOnly, lookupCandidates, type PitchEntry } from "./index";
import { toHiragana } from "@/lib/lang";

/**
 * Fetch the dictionary rows for these surfaces, in batches small enough for the query URL. Kana
 * words are also matched by reading, for words usually listed under kanji (りんご → 林檎).
 */
export async function loadPitchDict(db: SupabaseClient, words: string[]): Promise<PitchDict> {
  const dict = new PitchDict();
  const unique = [...new Set(words.filter(Boolean))];
  const kana = [...new Set(unique.filter(isKanaOnly).flatMap((w) => [w, toHiragana(w)]))];
  const seen = new Set<string>();
  for (const [column, list] of [["word", unique], ["reading", kana]] as const) {
    for (let i = 0; i < list.length; i += 80) {
      const { data, error } = await db.from("pitch_accents").select("word, reading, accents").in(column, list.slice(i, i + 80));
      if (error) {
        console.warn("[pitch] dictionary lookup failed:", error.message);
        return dict;
      }
      for (const row of (data ?? []) as PitchEntry[]) {
        const key = `${row.word}\t${row.reading}`;
        if (!seen.has(key)) dict.add(row);
        seen.add(key);
      }
    }
  }
  return dict;
}

/** All accents for one dictionary word (tap-to-translate popup). */
export async function pitchForWord(db: SupabaseClient, lemma: string, reading?: string | null): Promise<number[] | null> {
  const dict = await loadPitchDict(db, [lemma]);
  return dict.lookup(lemma, reading);
}

export interface PitchAnnotation {
  /** per scene: per word-spaced chunk accent */
  pitch: (number | null)[][];
  /** share of content words (not particles/punctuation) that got an accent */
  coverage: number;
}

/** Annotate word-spaced Japanese lines with per-chunk accents from the dictionary. */
export async function annotatePitch(db: SupabaseClient, lines: { text: string; reading?: string | null }[]): Promise<PitchAnnotation> {
  const words = lines.flatMap((l) => lookupCandidates(l.text, l.reading).words);
  const dict = await loadPitchDict(db, words);
  const pitch = lines.map((l) => annotateLine(l.text, l.reading, dict));
  const total = lines.reduce((n, l) => n + contentChunks(l.text), 0);
  const found = pitch.flat().filter((a) => a !== null).length;
  return { pitch, coverage: total ? Math.round((found / total) * 100) / 100 : 0 };
}
