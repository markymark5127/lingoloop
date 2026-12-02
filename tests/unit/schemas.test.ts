import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { STARTER_VOCAB } from "@/lib/content/starter-vocab";
import { STARTER_VOCAB_JA_TARGET } from "@/lib/content/japanese/vocab";
import { GAME_TYPES, buildGame, buildStoryChallenge, rng, type BuiltGame, type VocabEntry } from "@/lib/engine/games";
import { GameAnswerSchema, gameFromRow } from "@/lib/engine/game-schemas";
import { toCefr } from "@/lib/engine/level";
import { publicBody } from "@/lib/content/schemas";
import { ApiError, api, setUnauthorizedHandler } from "@/lib/client/api";

const es: VocabEntry[] = STARTER_VOCAB.map((v, i) => ({
  id: `es${i}`,
  lemma: v.lemma,
  translation: v.translation,
  emoji: v.emoji,
  article: v.article,
  pos: v.part_of_speech,
  example: v.example,
  exampleTranslation: v.example_translation,
  forms: v.forms,
}));
const ja: VocabEntry[] = STARTER_VOCAB_JA_TARGET.map((v, i) => ({
  id: `ja${i}`,
  lemma: v.lemma,
  translation: v.translation,
  emoji: v.emoji,
  article: null,
  pos: v.part_of_speech,
  example: v.example,
  exampleTranslation: v.example_translation,
  reading: v.reading,
  exampleReading: v.example_reading,
  forms: v.forms,
  accent: v.pitch_accent,
}));

/** What a stored game looks like after a trip through the jsonb columns. */
const stored = (g: BuiltGame) => JSON.parse(JSON.stringify({ game_type: g.type, payload: g.payload, answer: g.answer, vocab_ids: g.vocabIds }));

describe("game schemas", () => {
  it("accept every game the engine builds, in both languages and at every difficulty", () => {
    const built: BuiltGame[] = [];
    for (const [pool, lang] of [[es, "es"], [ja, "ja"]] as const) {
      for (const type of GAME_TYPES) {
        for (const difficulty of [1, 2, 3, 5]) {
          pool.forEach((focus, i) => {
            const g = buildGame(type, focus, pool, difficulty, rng(i + difficulty * 1000), lang);
            if (g) built.push(g);
          });
        }
      }
    }
    const story = buildStoryChallenge("ロボと月", ["🤖🌙", "📡🌍"], ["🐶", "🎂", "🏮🎆"], [], rng(6), "ja", 2);
    if (story) built.push(story);

    const types = new Set(built.map((g) => g.type));
    expect([...types].sort()).toEqual([...GAME_TYPES].sort());
    // Both pitch-accent modes are covered.
    expect(new Set(built.flatMap((g) => (g.payload.type === "pitch_accent" ? [g.payload.mode] : [])))).toEqual(new Set(["pattern", "pair"]));
    for (const g of built) expect(gameFromRow(stored(g))).toEqual(g);
  });

  it("reject a stored row that doesn't match", () => {
    const g = buildGame("picture_choice", es[0], es, 1, rng(1))!;
    expect(() => gameFromRow({ ...stored(g), game_type: "chess" })).toThrow();
    expect(() => gameFromRow({ ...stored(g), answer: { type: "picture_choice" } })).toThrow();
    expect(GameAnswerSchema.safeParse({ type: "fill_blank", word: 3 }).success).toBe(false);
  });
});

describe("toCefr", () => {
  it("narrows database strings to a CEFR band", () => {
    expect(toCefr("B1")).toBe("B1");
    expect(toCefr("Z9")).toBe("A1");
    expect(toCefr(null, "A2")).toBe("A2");
  });
});

describe("publicBody", () => {
  const q = { q: "What happened?", options: ["a", "b", "c"], answer: 2, q_ja: "何が起きた？" };

  it("removes every answer and keeps the rest of the body", () => {
    const out = publicBody({ scenes: [{ text: "Hola" }], questions: [q], chapters: [{ title: "Uno", paragraphs: [{ es: "x" }], questions: [q] }] });
    expect(JSON.stringify(out)).not.toContain('"answer"');
    expect(out.questions).toEqual([{ q: q.q, options: q.options }]);
    expect(out.chapters?.[0]).toMatchObject({ title: "Uno", paragraphs: [{ es: "x" }], questions: [{ q: q.q, options: q.options }] });
    expect(out).toMatchObject({ scenes: [{ text: "Hola" }] });
  });

  it("throws rather than pass through questions it can't read", () => {
    expect(() => publicBody({ questions: [{ prompt: "?", answer: 1 }] })).toThrow();
  });
});

describe("api()", () => {
  const json = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
  afterEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
  });

  it("returns the parsed response, typed from the schema", async () => {
    vi.stubGlobal("fetch", json({ id: "s1", extra: true }));
    const out = await api("/api/x", z.object({ id: z.string() }));
    expect(out).toEqual({ id: "s1" });
  });

  it("throws an ApiError when the response doesn't match the schema", async () => {
    vi.stubGlobal("fetch", json({ id: 42 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(api("/api/x", z.object({ id: z.string() }))).rejects.toBeInstanceOf(ApiError);
  });

  it("surfaces the server's error message and calls the 401 handler", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal("fetch", json({ error: "Sign in again" }, 401));
    await expect(api("/api/x", z.unknown())).rejects.toMatchObject({ status: 401, message: "Sign in again" });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
