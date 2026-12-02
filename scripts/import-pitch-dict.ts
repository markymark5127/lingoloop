/**
 * Import the Kanjium pitch accent dictionary (~124k words) into `pitch_accents`, then fill in
 * `vocabulary_items.pitch_accent` for Japanese words that don't have one yet (only where the
 * dictionary lists a single accent, so the pitch game never teaches an uncertain answer).
 *
 *   npm run pitch:import                         # download from GitHub
 *   npm run pitch:import -- --file=accents.txt   # use a local copy
 *   npm run pitch:import:hosted
 *
 * Data: Kanjium by Uros O., CC BY-SA 4.0 — https://github.com/mifunetoshiro/kanjium
 * "The pitch accent notation, verb particle data, phonetics, homonyms and other additions or
 * modifications to EDICT, KANJIDIC or KRADFILE were provided by Uros O. through his free database."
 */
import { config } from "dotenv";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/types";
import { PitchDict, parseKanjiumLine, type PitchEntry } from "../src/lib/pitch";

config({ path: ".env.local" });
config();

const SOURCE = "https://raw.githubusercontent.com/mifunetoshiro/kanjium/master/data/source_files/raw/accents.txt";
const file = process.argv.find((a) => a.startsWith("--file="))?.slice("--file=".length);
const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function source(): Promise<string> {
  if (file) return readFile(file, "utf8");
  console.log(`[pitch] downloading ${SOURCE}`);
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
  return res.text();
}

async function main() {
  const text = await source();
  // Merge duplicate (word, reading) lines, keeping the first-listed accent first.
  const merged = new Map<string, PitchEntry>();
  let skipped = 0;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const e = parseKanjiumLine(line);
    if (!e) {
      skipped++;
      continue;
    }
    const key = `${e.word}\t${e.reading}`;
    const prev = merged.get(key);
    merged.set(key, prev ? { ...prev, accents: [...new Set([...prev.accents, ...e.accents])] } : e);
  }
  const rows = [...merged.values()];
  console.log(`[pitch] ${rows.length} entries (${skipped} unparseable lines skipped)`);

  const BATCH = 2000;
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await db.from("pitch_accents").upsert(rows.slice(i, i + BATCH), { onConflict: "word,reading" });
    if (error) throw new Error(`upsert at ${i}: ${error.message}`);
    process.stdout.write(`\r[pitch] imported ${Math.min(i + BATCH, rows.length)}/${rows.length}`);
  }
  process.stdout.write("\n");

  // Backfill the app vocabulary.
  const dict = new PitchDict(rows);
  const { data: vocab, error } = await db.from("vocabulary_items").select("id, lemma, reading").eq("language", "ja").is("pitch_accent", null);
  if (error) throw new Error(`load vocab: ${error.message}`);
  let filled = 0;
  for (const v of vocab ?? []) {
    const accents = dict.lookup(v.lemma, v.reading);
    if (accents?.length !== 1) continue;
    const { error: uErr } = await db.from("vocabulary_items").update({ pitch_accent: accents[0] }).eq("id", v.id);
    if (uErr) throw new Error(`update ${v.lemma}: ${uErr.message}`);
    filled++;
  }
  console.log(`[pitch] vocabulary: filled pitch accent for ${filled} of ${vocab?.length ?? 0} untagged Japanese words`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
