/**
 * Runtime schemas for games stored in `game_instances`. The payload and the secret answer live in
 * JSON columns, so they come back from the database as `Json`. They are parsed here, once, before
 * the server grades an answer against them. Each schema is annotated with the engine's own type,
 * so the compiler flags any drift between the two.
 */
import { z } from "zod";
import { GAME_TYPES, type BuiltGame, type GameAnswer, type GamePayload } from "./games";
import type { Row } from "@/lib/supabase/types";

const audio = z.enum(["auto", "tap", "none"]);
const instruction = { instruction: z.string(), instructionReading: z.string().optional() };
const option = z.object({ id: z.string(), emoji: z.string(), label: z.string() });

export const GamePayloadSchema: z.ZodType<GamePayload> = z.union([
  z.object({ type: z.literal("picture_choice"), ...instruction, options: z.array(option) }),
  z.object({ type: z.literal("drag_drop"), ...instruction, target: z.object({ emoji: z.string(), label: z.string() }), items: z.array(option) }),
  z.object({ type: z.literal("audio_match"), ...instruction, speak: z.string(), options: z.array(option) }),
  z.object({
    type: z.literal("sentence_builder"),
    ...instruction,
    emoji: z.string().optional(),
    speak: z.string().optional(),
    audio,
    tokens: z.array(z.object({ id: z.string(), text: z.string(), sub: z.string().optional() })),
  }),
  z.object({
    type: z.literal("fill_blank"),
    ...instruction,
    emoji: z.string().optional(),
    speak: z.string().optional(),
    audio,
    before: z.string(),
    after: z.string(),
    beforeReading: z.string().optional(),
    afterReading: z.string().optional(),
    options: z.array(z.string()),
  }),
  z.object({
    type: z.literal("memory_match"),
    ...instruction,
    cards: z.array(z.object({ id: z.string(), face: z.string(), sub: z.string().optional(), kind: z.enum(["word", "picture"]) })),
  }),
  z.object({ type: z.literal("story_challenge"), ...instruction, contentTitle: z.string(), options: z.array(z.string()) }),
  z.object({
    type: z.literal("pitch_accent"),
    mode: z.literal("pattern"),
    ...instruction,
    word: z.string(),
    reading: z.string(),
    morae: z.array(z.string()),
    speak: z.string().optional(),
    audio,
    options: z.array(z.array(z.number())),
  }),
  z.object({
    type: z.literal("pitch_accent"),
    mode: z.literal("pair"),
    ...instruction,
    reading: z.string(),
    morae: z.array(z.string()),
    contour: z.array(z.number()),
    speak: z.string().optional(),
    audio,
    options: z.array(z.object({ id: z.string(), emoji: z.string() })),
  }),
]);

export const GameAnswerSchema: z.ZodType<GameAnswer> = z.union([
  z.object({ type: z.enum(["picture_choice", "drag_drop", "audio_match"]), optionId: z.string() }),
  z.object({ type: z.literal("sentence_builder"), sentence: z.string() }),
  z.object({ type: z.literal("fill_blank"), word: z.string() }),
  z.object({ type: z.literal("memory_match"), pairs: z.record(z.string(), z.string()) }),
  z.object({ type: z.enum(["story_challenge", "pitch_accent"]), index: z.number() }),
]);

export const GameTypeSchema = z.enum(GAME_TYPES);

/** A stored game row as the engine's `BuiltGame`. Throws if the row doesn't match the schemas. */
export function gameFromRow(row: Pick<Row<"game_instances">, "game_type" | "payload" | "answer" | "vocab_ids">): BuiltGame {
  return {
    type: GameTypeSchema.parse(row.game_type),
    payload: GamePayloadSchema.parse(row.payload),
    answer: GameAnswerSchema.parse(row.answer),
    vocabIds: row.vocab_ids,
  };
}
