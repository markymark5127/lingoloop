# LingoLoop

[![CI](https://github.com/markymark5127/lingoloop/actions/workflows/ci.yml/badge.svg)](https://github.com/markymark5127/lingoloop/actions/workflows/ci.yml)

An AI-powered language immersion app for adults: **Spanish** (for English and Japanese speakers) and **Japanese** (for English speakers). You learn through short videos, narrated stories, mini-games and roleplay conversations, and **one adaptive learning engine** personalizes all four. A word you miss in a game comes back in your next recommended story. A word you use correctly in conversation counts as production practice.

**Live:** https://lingoloop-black.vercel.app
**Demo login:** <!-- TODO(mark): add a demo account, e.g. `demo@… / …`, or delete this line --> _coming soon. Sign up with any email for now._

**Stack:** TypeScript · Next.js 16 (App Router, Route Handlers) · React 19 · Tailwind v4 · Zod · Supabase (Postgres + RLS, Auth, Storage) · OpenAI (text, TTS, STT) · Grok Imagine (video) · Playwright + ffmpeg media worker · Vitest + Playwright tests · GitHub Actions CI.

## Screenshots

<!-- TODO(mark): add 3–4 screenshots to docs/screenshots/ and uncomment.
| Video feed | Story reader | Games | Progress |
|---|---|---|---|
| ![Video feed with tap-to-translate captions](docs/screenshots/videos.png) | ![Story reader](docs/screenshots/story.png) | ![Pitch accent game](docs/screenshots/games.png) | ![Progress dashboard](docs/screenshots/progress.png) |
-->
_Screenshots coming soon. In the meantime, see the live app._

## Quick start (local)

Prerequisites: Node 24+, Docker or Podman, the Supabase CLI, ffmpeg, espeak-ng.

```bash
npm install
npx playwright install chromium        # used by the video renderer and the e2e tests
supabase start                         # Podman: export DOCKER_HOST=unix:///run/user/$UID/podman/podman.sock
cp .env.example .env.local             # fill in the keys printed by `supabase start`
supabase db reset                      # applies supabase/migrations
npm run seed                           # vocabulary, starter stories, starter video scripts
npm run pitch:import                   # Japanese pitch accent dictionary (Kanjium, ~124k words)
npm run worker -- --once               # renders the 6 starter videos into real MP4s
npm run build && npm start             # http://localhost:3000
npm run worker                         # in a second terminal: processes generation jobs
```

Set `OPENAI_API_KEY` in `.env.local` to turn on live LLM generation, AI conversation, OpenAI TTS narration and server-side transcription. Without a key, the app runs on its **offline content engine** (template-based generation, a rule-based roleplay partner, espeak-ng narration, browser speech APIs). The UI labels which engine is active.

Password-reset emails go to Mailpit locally: http://127.0.0.1:54324.

## Tests

```bash
npm test                 # Vitest: learning engine (mastery, SM-2, levels, recommendations, games)
npm run test:e2e         # Playwright: full reviewer journey + generation pipeline (worker must be running)
npm run typecheck && npm run lint
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint, unit tests and a production build on every push and pull request. The build needs no secrets or network access: fonts are vendored in `src/app/fonts`.

Database types in `src/lib/supabase/database.types.ts` are generated from the migrations. Run `npm run db:types` against a local database after changing a migration.

The e2e suite covers: signup → onboarding → playable video with tap-to-translate and saved words → story narration, bookmarking and comprehension → 6 game types with server-validated feedback (plus replay protection) → conversation with end-of-session corrections → progress reflects activity → logout/login persistence → a second account can't read the first account's data, through the API **and** directly against Postgres with its own JWT → the adaptive engine re-ranks content after a missed word → async video/story generation through the worker.

## Architecture

```
Browser (React)  ──auth only──▶ Supabase Auth
     │
     ▼ fetch (session cookie)
Next.js route handlers ── verify JWT (getClaims) ── Zod-validate ── rate limit / quotas
     │                    │
     │                    ├─ learning service (src/lib/learning) ─ engine (src/lib/engine, pure TS)
     │                    └─ AI provider (OpenAI | offline)
     ▼
Postgres (RLS on every table) ◀── media worker (worker/) ── claims jobs with FOR UPDATE SKIP LOCKED
                                      script → narration (TTS/espeak) → frames (Chromium) → ffmpeg MP4 + WebVTT → Storage
```

- **Learning engine** (`src/lib/engine`): deterministic, unit-tested TypeScript. It keeps separate recognition / listening / production estimates for each word. Passive exposure is capped at 0.3, so time alone never makes a word "strong". SM-2 spaced review schedules each word, and CEFR bands change only from accuracy plus retained words. Content scoring favors mostly-familiar material with a few due words and ≤25% new words.
- **Security:** the browser never queries data tables directly. RLS still enforces own-rows-only reads. Integrity-sensitive tables (attempts, mastery, events) are read-only to clients, so the server writes them after validating. Secret game answers are excluded from client SELECT with column privileges. Comprehension answers are stripped before content leaves the server. API keys are server-only.
- **AI safety rails:** every AI response is Zod-validated and checked for the target language and sentence length per level, then retried with the errors fed back, or rejected. Games are data-only templates rendered by fixed components. The AI never sends code to the browser.

## Japanese captions & pitch accent

- **Pitch dictionary:** `npm run pitch:import` loads [Kanjium](https://github.com/mifunetoshiro/kanjium)'s `accents.txt` (CC BY-SA 4.0; attribution shown in Settings) into `pitch_accents`, and tags untagged Japanese vocabulary that has a single accent. Logic lives in `src/lib/pitch`.
- **Video captions:** before a Japanese video renders, the worker annotates every caption word with its dictionary accent (`body.scenes[].pitch`) and refuses to render if readings are missing, contain kanji, or don't line up with the words. Conjugated forms only get an accent from rules that hold for every verb (〜ま↓す, 〜ませ↓ん …), never guessed from the dictionary form. The WebVTT track carries furigana as `<ruby>`, and its media metadata records pitch coverage and per-scene caption QA.
- **On-camera speech (Grok Imagine):** each clip is checked for burned-in text (frames plus a sharper crop of the subtitle band, aware of kana/kanji) and its audio is transcribed and compared with the caption. Clips that fail are regenerated (`IMAGINE_MAX_ATTEMPTS`). If speech still doesn't match (`CAPTION_MATCH_MIN`), the line is re-voiced with TTS, so captions always match the audio.
- **In the app:** the 〽️ button on Japanese videos draws pitch marks over caption words. Tapping a word shows its dictionary contour, and **Hear** asks the TTS voice for that accent and lights up each mora as it plays.

## Decisions & tradeoffs

**Grading runs on the server.** Game answers are stored in `game_instances.answer`, which clients can't select (column privileges), and comprehension answers are stripped before content leaves the server (`publicBody`). The browser sends a response and gets back a verdict. Mastery and the review schedule are written by the server, never by the client. This matters because those numbers drive everything else: if a client could mark its own answers correct, recommendations, levels and the progress page would all be fiction. The cost is a round trip per answer and slightly slower feedback in fast games like memory match, where each flipped pair is checked on the server.

**Passive viewing is capped at 0.3.** Each word has separate recognition, listening and production scores from 0 to 1. Seeing a word in a video or story nudges its score, but only up to 0.3 (`EXPOSURE_CAP` in `src/lib/engine/mastery.ts`). Getting past "developing" (0.35) takes assessed answers. Without the cap, watching videos on autoplay would mark words as learned, and the engine would stop reviewing words the learner can't actually recall. The tradeoff is that someone who really learns well from input alone looks less advanced than they are until they play a game or take a quiz.

**A modified SM-2 schedule** (`src/lib/engine/srs.ts`). SM-2 is simple, well understood and easy to unit-test, which matters more here than the last few percent of retention a newer algorithm like FSRS might give. The changes for this app:
- Quality comes from the answer instead of a self-rating: wrong = 1–2, right after a retry = 3, right = 4, right in under 4 seconds = 5. Learners never have to grade themselves.
- A missed word comes back in 10 minutes, not tomorrow, so it can resurface in the same session.
- The second interval is 3 days instead of 6. Learners here are beginners, and a week-long first gap loses too many words.
- A lapse costs a flat 0.2 of ease, with a floor of 1.3, so one bad day doesn't sink a word's schedule.

**Typed end to end.** The Supabase clients are typed with generated database types, so a query's result type follows the schema and a renamed column fails the typecheck. JSON columns and API responses are parsed with Zod at the boundary, not cast: stored games (`gameFromRow`), job rows in the worker, and every response the browser reads (`api(path, schema)` in `src/lib/client/api.ts`).

**Learner-triggered generation is off by default.** Grok Imagine bills per second of video, so `NEXT_PUBLIC_GENERATION_ENABLED` must be set to `true` before learners can request new videos or stories. The library is filled with starter content generated ahead of time (`npm run starters:hosted`).

## AI-assisted changes

Most of this codebase was written with AI coding agents (Claude Code), working from my direction. Here is what they wrote:

- **First version** (`70aa83f`, ~16,500 lines in one commit). The initial vertical slice was agent-written from my spec. Committing it in one piece makes that history hard to review; later work is split into pull requests.
- **Pull requests #1–#7** were all agent-written (each PR description says so): Japanese as a target language, the onboarding fix, video autoplay, Grok Imagine videos, turning off generation, H.264 Baseline encoding, and Japanese captions with pitch accent.
- **This cleanup** (typed Supabase clients, Zod-parsed API responses, CI, the `useApiQuery` hook, local fonts, this README) was also agent-assisted.

What I reviewed, changed or decided myself:
<!-- TODO(mark): only you can fill this in honestly. Be specific: e.g. which designs you chose (server-side grading, the 0.3 cap,
     turning off paid generation), bugs you caught in review, what you rewrote by hand, what you tested on real devices
     (Firefox on Linux playback → PR #6), and anything you rejected. Delete this comment when done. -->
- _TODO_

## What works / what's incomplete

Working: everything in the e2e list above, plus Japanese (furigana, pitch accent games and captions), AI-generated videos with on-camera speech, dark/light theme, mobile bottom nav / desktop sidebar, account deletion, password reset, daily goal/streak/history, recommendations, and a story-challenge game built from watched videos.

Not done / limitations:
- The web app runs on Vercel with hosted Supabase. The media worker isn't part of that deployment: it needs ffmpeg + Chromium, so it runs separately against the hosted database (`npm run worker:hosted`).
- Learner-triggered generation is off by default (see above).
- The voice round-trip can't be automated in headless tests. Microphone input uses browser SpeechRecognition, or OpenAI transcription when a key is set.
- In audio-match games the spoken word is sent to the client (needed for browser TTS), so a determined user could inspect it.
- The rate limiter is in-memory, per instance. Use Redis/Upstash in production.
- Japanese text uses the device's Japanese system font (Hiragino, Yu Gothic, Noto Sans CJK) instead of a bundled web font, to avoid a multi-megabyte download.
