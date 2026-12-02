/**
 * What the browser expects back from each API route, as Zod schemas for `api(path, schema)`.
 * Page types are inferred from these (`z.infer`), so there is one definition per response shape.
 * Schemas list only the fields the UI reads; unknown fields are dropped when parsed.
 */
import { z } from "zod";
import { GamePayloadSchema, GameTypeSchema } from "@/lib/engine/game-schemas";
import { ConversationSummary } from "@/lib/content/schemas";

const str = z.string();
/** A string the server may send as null/absent; the UI treats that as "". */
const text = z.string().nullish().transform((v) => v ?? "");

// ---------------------------------------------------------------- content
export const PublicQuestion = z.object({ q: str, options: z.array(str) });
export type PublicQuestion = z.infer<typeof PublicQuestion>;

const Media = z.object({ kind: str, public_url: str.nullable(), duration_ms: z.number().nullable() });
const Progress = z.object({ position: z.number(), completed: z.boolean(), bookmarked: z.boolean(), liked: z.boolean(), skipped: z.boolean() });
const Recommendation = z.object({ reasons: z.array(str), counts: z.record(str, z.number()) });

const ListItem = {
  id: str,
  title: str,
  genre: str,
  cefr: str,
  summary: str.nullable(),
  source: str,
  media: z.array(Media),
  progress: Progress.nullable(),
  recommendation: Recommendation,
};

export const VideoScene = z.object({
  text: str,
  reading: str.optional(),
  /** Japanese: pitch accent per word (from the pitch dictionary, added when the video was rendered) */
  pitch: z.array(z.number().nullable()).optional(),
  translation: str,
  emoji: str,
});
export const VideoItem = z.object({
  ...ListItem,
  body: z.object({
    scenes: z.array(VideoScene),
    questions: z.array(PublicQuestion),
    timings: z.array(z.object({ start: z.number(), end: z.number() })).optional(),
  }),
});
export type VideoItem = z.infer<typeof VideoItem>;
export const VideoList = z.object({ items: z.array(VideoItem) });

const Paragraph = z.object({ es: str, reading: str.optional(), en: str });

export const StoryItem = z.object({
  ...ListItem,
  series: str.nullable(),
  series_order: z.number().nullable(),
  body: z.object({ chapters: z.array(z.object({ title: str, paragraphs: z.array(Paragraph) })) }),
});
export type StoryItem = z.infer<typeof StoryItem>;
export const StoryList = z.object({ items: z.array(StoryItem) });

export const Story = z.object({
  id: str,
  title: str,
  genre: str,
  cefr: str,
  summary: text,
  series: str.nullable(),
  series_order: z.number().nullable(),
  body: z.object({
    characters: z.array(str).default([]),
    chapters: z.array(z.object({ title: str, paragraphs: z.array(Paragraph), questions: z.array(PublicQuestion) })),
  }),
  progress: Progress.nullable(),
  next: z.object({ id: str, title: str }).nullable(),
});
export type Story = z.infer<typeof Story>;

export const QuizResult = z.object({ results: z.array(z.object({ correct: z.boolean(), answer: z.number() })), correct: z.number(), total: z.number() });
export type QuizResult = z.infer<typeof QuizResult>;

// ---------------------------------------------------------------- generation
export const Job = z.object({
  id: str,
  status: z.enum(["queued", "running", "succeeded", "failed"]),
  progress: z.number().default(0),
  error: str.nullable().default(null),
  content_id: str.nullable().default(null),
});
export type Job = z.infer<typeof Job>;
export const GenerateResponse = z.union([
  z.object({ reused: z.literal(true), contentId: str, title: str }),
  z.object({ reused: z.literal(false).optional(), job: Job, joined: z.boolean().optional() }),
]);
export const JobStatus = z.object({ job: Job });

// ---------------------------------------------------------------- learner
export const Me = z.object({
  email: text,
  displayName: text,
  aiMode: z.enum(["openai", "offline"]),
  prefs: z.object({
    level: str,
    interests: z.array(str),
    daily_goal_minutes: z.number(),
    native_language: str.optional(),
    target_language: str.optional(),
    levels: z.record(str, str).nullish(),
  }),
});
export type Me = z.infer<typeof Me>;

const Recommendations = z.array(z.object({ title: str, detail: str, href: str }));
const Correct = z.object({ correct: z.number(), total: z.number() });

export const ProgressReport = z.object({
  level: str,
  levelDecision: z.object({ level: str, change: str, reason: str }),
  dailyGoalMinutes: z.number(),
  todayMinutes: z.number(),
  streak: z.number(),
  time: z.object({ totalMinutes: z.number(), byActivity: z.record(str, z.number()) }),
  history: z.array(z.object({ date: str, minutes: z.number() })),
  vocabulary: z.object({
    counts: z.object({ seen: z.number(), strong: z.number(), developing: z.number(), needsPractice: z.number(), due: z.number(), saved: z.number() }),
    words: z.array(
      z.object({
        vocabId: str,
        lemma: str,
        translation: str,
        emoji: str.nullable(),
        label: str,
        mastery: z.number(),
        due: z.boolean(),
        saved: z.boolean(),
        skills: z.record(str, str),
      }),
    ),
  }),
  performance: z.object({ comprehension: Correct, games: Correct, skills: z.object({ reading: z.number(), listening: z.number(), speaking: z.number() }) }),
  recommendations: Recommendations,
});
export type ProgressReport = z.infer<typeof ProgressReport>;

// ---------------------------------------------------------------- games
export const Game = z.object({ id: str, type: GameTypeSchema, difficulty: z.number(), payload: GamePayloadSchema, reason: str, skill: str });
export type Game = z.infer<typeof Game>;

export const Feedback = z.object({
  correct: z.boolean(),
  expected: z.union([str, z.record(str, str)]),
  answerText: str.nullable(),
  focus: z.object({ lemma: str, reading: str.nullable(), emoji: str.nullable() }).nullable(),
  mastery: z.array(z.object({ lemma: str.optional(), skill: str, value: z.number(), label: str })),
  level: z.object({ level: str, change: z.enum(["up", "down", "same"]), reason: str }),
});
export type Feedback = z.infer<typeof Feedback>;

export const PairCheck = z.object({ match: z.boolean() });

// ---------------------------------------------------------------- talk
const Scenario = z.object({ id: str, title: str, emoji: str, character: str, goal: str });
export const ConversationList = z.object({
  scenarios: z.array(Scenario),
  sessions: z.array(z.object({ id: str, scenario: str, character_name: str, status: str, created_at: str })),
});
export type ConversationList = z.infer<typeof ConversationList>;
export const Created = z.object({ id: str });

export const Message = z.object({
  id: str,
  role: z.enum(["user", "assistant"]),
  content: str,
  reading: str.nullish(),
  translation: str.nullish(),
  via_voice: z.boolean().optional(),
});
export type Message = z.infer<typeof Message>;

export const Conversation = z.object({
  session: z.object({ id: str, status: str, level: str, summary: ConversationSummary.nullable() }),
  scenario: Scenario.omit({ id: true }),
  messages: z.array(Message),
  aiMode: z.enum(["openai", "offline"]),
});
export type Conversation = z.infer<typeof Conversation>;
export const Exchange = z.object({ userMessage: Message, reply: Message });
export const Ended = z.object({ summary: ConversationSummary });

// ---------------------------------------------------------------- tap to translate
export const Lookup = z.object({
  found: z.boolean(),
  source: z.enum(["dictionary", "ai"]).optional(),
  vocabId: str.nullish(),
  lemma: str.optional(),
  reading: str.nullish(),
  translation: str.optional(),
  partOfSpeech: str.optional(),
  emoji: str.nullish(),
  example: str.nullish(),
  /** Japanese: dictionary pitch accent(s), most common first */
  pitch: z.object({ reading: str, accents: z.array(z.number()) }).nullish(),
});
export type Lookup = z.infer<typeof Lookup>;
