import { z } from "zod";
import { route, requireUser, parseJson, rateLimit, HttpError } from "@/lib/api/http";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getProfile, loadVocab, reassessLevel, recordAnswers, targetOf } from "@/lib/learning/service";
import { GAME_SKILL, GAME_WEIGHT, checkPair, label, validate } from "@/lib/engine";
import { gameFromRow } from "@/lib/engine/game-schemas";

const Body = z.object({
  response: z.union([
    z.object({ optionId: z.string().max(64) }),
    z.object({ tokenIds: z.array(z.string().max(16)).max(20) }),
    z.object({ word: z.string().max(80) }),
    z.object({ pairs: z.array(z.tuple([z.string().max(32), z.string().max(32)])).max(12) }),
    z.object({ index: z.number().int().min(0).max(5) }),
  ]).optional(),
  checkPair: z.tuple([z.string().max(32), z.string().max(32)]).optional(),
  timeMs: z.number().int().min(0).max(600000).optional(),
  mistakes: z.number().int().min(0).max(100).optional(),
});

/** Validate an answer on the server, record the attempt, and update mastery + review schedule. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit(`answer:${user.id}`, 120);
  const { id } = await ctx.params;
  const b = await parseJson(req, Body);
  const admin = supabaseAdmin();
  const { data: g } = await admin.from("game_instances").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!g) throw new HttpError(404, "Game not found");
  const game = gameFromRow(g);

  // Memory match: check a single flipped pair without ending the game.
  if (b.checkPair) return { match: checkPair(game.answer, b.checkPair[0], b.checkPair[1]) };

  if (g.answered_at) throw new HttpError(409, "This game was already answered");
  if (!b.response) throw new HttpError(400, "Missing response");
  const v = validate(game, b.response);
  // Memory match counts as fully correct only with few mistakes.
  const correct = game.type === "memory_match" ? v.correct && (b.mistakes ?? 0) <= 2 : v.correct;
  const perVocab = game.type === "memory_match" ? v.perVocab.map((p) => ({ ...p, correct })) : v.perVocab;

  await admin.from("game_attempts").insert({ game_id: id, user_id: user.id, response: b.response, correct, time_ms: b.timeMs ?? null });
  await admin.from("game_instances").update({ answered_at: new Date().toISOString() }).eq("id", id);

  const type = game.type;
  const skill = GAME_SKILL[type];
  const rows = await recordAnswers(
    admin,
    user.id,
    perVocab.map((p) => ({ vocabId: p.vocabId, skill, correct: p.correct, weight: GAME_WEIGHT[type], timeMs: b.timeMs })),
    "game",
    null,
    { game_id: id, game_type: type },
  );
  const level = await reassessLevel(admin, user.id);
  // Immersion: feedback is the word itself (picture + reading), never a translation.
  const vocab = await loadVocab(admin, targetOf(await getProfile(admin, user.id)));
  const byId = new Map(vocab.map((x) => [x.id, x]));
  const focus = byId.get(g.vocab_ids[0]);
  const expectedVocab = typeof v.expected === "string" ? byId.get(v.expected) : undefined;
  return {
    correct,
    expected: v.expected,
    answerText: game.payload.type === "pitch_accent" ? null : game.payload.type === "story_challenge" ? game.payload.options[Number(v.expected)] : expectedVocab ? `${expectedVocab.emoji ? `${expectedVocab.emoji} ` : ""}${expectedVocab.lemma}` : typeof v.expected === "string" ? v.expected : null,
    focus: focus ? { lemma: focus.lemma, reading: focus.reading ?? null, emoji: focus.emoji } : null,
    mastery: rows.slice(0, 3).map((r) => ({ lemma: byId.get(r.vocab_id)?.lemma, skill, value: r[skill], label: label(r[skill]) })),
    level,
  };
});
