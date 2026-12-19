# studymate-ai
AI-powered study assistant for university students

## What this is

StudyMate is a Next.js app that gives university students an AI study partner with
three modes:

| Mode | What it does |
| --- | --- |
| **Tutor** | Explains concepts from the ground up, with worked examples and a check-your-understanding question. |
| **Summarize** | Turns lecture notes or articles into a gist, key points, definitions and exam traps. |
| **Quiz** | Generates practice questions, hides the answers, then grades your attempts. |

The AI runs through a local **9Router** gateway (OpenAI-compatible API on
`http://localhost:20128/v1`), so no third-party account is required. The API key stays
server-side: the browser only talks to `/api/chat`, which proxies the stream.

## Stack

- Next.js 16 (App Router, Turbopack) + React 19 + TypeScript
- Tailwind CSS v4
- Streaming chat via Server-Sent Events
- Conversation history persisted in `localStorage` per mode

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in NINEROUTER_API_KEY
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NINEROUTER_BASE_URL` | `http://localhost:20128/v1` | 9Router OpenAI-compatible endpoint |
| `NINEROUTER_API_KEY` | — | Required. 9Router key; server-side only |
| `NINEROUTER_MODEL` | `cbai/deepseek-v4.1-flash` | Model used for every request |

`.env.local` is git-ignored. Never commit the key and never expose it to the client.

## API

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/chat` | `POST` | `{ mode, messages }` → SSE stream of assistant deltas |
| `/api/status` | `GET` | Gateway reachability, model name, latency |

`mode` is one of `tutor`, `summarize`, `quiz`. `messages` is `[{ role, content }]`
ending with a `user` message; the server prepends the mode's system prompt.

## Project layout

```
src/
  app/
    api/chat/route.ts      # streaming proxy to 9Router
    api/status/route.ts    # gateway health check
    layout.tsx, page.tsx, globals.css
  components/
    studymate.tsx          # chat UI (client component)
    markdown.tsx           # markdown rendering for answers
  lib/
    config.ts              # env-driven 9Router config (server only)
    modes.ts               # study modes + system prompts
```

## Scripts

```bash
npm run dev      # dev server
npm run build    # production build
npm start        # serve the build
npm run lint     # eslint
```

---

## What is in the app now

| Route | Purpose |
| --- | --- |
| `/` | Landing page: what StudyMate does, how the study loop works |
| `/dashboard` | Overview: usage counts, tool shortcuts |
| `/dashboard/chat` | Streaming AI chat tutor with saved history |
| `/dashboard/summarize` | Notes → gist, key points, definitions, exam traps, self-check questions |
| `/dashboard/flashcards` | Topic or notes → flip-card set, shuffle, saved sets |
| `/dashboard/quiz` | Multiple-choice quiz with scoring, explanations and attempt history |
| `/dashboard/planner` | Subjects + exam dates + free hours → weekly schedule |
| `/chat` | Original three-mode chat workspace (tutor / summarize / quiz) |

Every AI feature is server-rendered through a route handler; the browser never sees the
gateway key.

### API routes

| Route | Method | Body | Returns |
| --- | --- | --- | --- |
| `/api/ai/test` | `GET` | — | `{ ok, reply, servedBy, latencyMs }` |
| `/api/chat` | `POST` | `{ mode, messages }` | SSE stream of assistant deltas |
| `/api/summarize` | `POST` | `{ notes, focus? }` | `{ summary }` |
| `/api/flashcards` | `POST` | `{ source, count }` | `{ set: { title, cards } }` |
| `/api/quiz` | `POST` | `{ source, count }` | `{ quiz: { title, questions } }` |
| `/api/planner` | `POST` | `{ subjects, hoursPerDay, daysPerWeek, startDate, notes? }` | `{ plan }` |
| `/api/status` | `GET` | — | Gateway reachability, model, latency |

Structured features ask the model for JSON, strip code fences, validate every field and
retry once with a corrective prompt before returning a 502.

### Persistence

History lives in `localStorage` behind `src/lib/storage.ts` (snapshot cache +
`useSyncExternalStore`) and the `useStoredState` hook, so it can be swapped for a
database later without touching components.

| Key | Contents |
| --- | --- |
| `studymate:chat:v2` | Chat tutor messages |
| `studymate:summaries:v1` | Last 8 summaries |
| `studymate:flashcards:v1` | Last 10 flashcard sets |
| `studymate:quiz-results:v1` | Last 10 quiz attempts |
| `studymate:planner:v1` | Last 6 study plans |
| `studymate:theme:v1` | `dark` or `light` |

### Running 9Router

The app expects an OpenAI-compatible gateway on `http://localhost:20128/v1`.

```bash
# start the local gateway (if it is not already running)
9router

# confirm it answers before blaming the app
curl -s http://localhost:20128/v1/models \
  -H "Authorization: Bearer $NINEROUTER_API_KEY" | head -c 200

# confirm the app is wired to it
curl -s http://localhost:3000/api/ai/test
```

`/api/ai/test` returns `{ "ok": true, "servedBy": "<model>" }` when the whole path works.
The sidebar shows the same check as `gateway online · <ms>`.

### Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `9Router rejected the API key` / 401 `Missing API key` | `NINEROUTER_API_KEY` empty | Put your 9Router key in `.env.local`, restart `npm run dev` |
| `Cannot reach 9Router at …` | Gateway not running | Start `9router`, then reload |
| `The model kept returning malformed JSON` | Model drifted from the schema | Retry; shorten very long notes |
| `gateway offline` in the sidebar | `/api/status` could not reach the gateway | Check port 20128 |

### Notes on the build

- Model is set by `NINEROUTER_MODEL` (default `testinghermes` in `.env.example`).
- `NINEROUTER_FALLBACK_MODELS` is a comma-separated chain used when an upstream returns
  5xx, so one blocked provider does not take the app down.
- The theme toggle (sidebar, bottom) switches dark/light; both use the same CSS variables
  defined in `src/app/globals.css`.
- `.env.local` is git-ignored. Only `.env.example` is committed, with empty values.


---

## Accounts, database and data ownership

Phase 5 moved StudyMate from "localStorage only" to real accounts with a database.

### What changed

- **Auth.js (NextAuth v5)** with email + password credentials. Passwords are hashed with
  bcrypt (cost 12) in `src/app/api/auth/register/route.ts`.
- Every `/dashboard/**` page redirects to `/login` when there is no session
  (`src/app/dashboard/layout.tsx`). Every AI, document and state route returns `401` when
  signed out (`src/lib/require-user.ts`).
- Chat history, summaries, flashcard sets, quiz attempts, study plans and the review log
  live in the `StateDoc` table, one row per user and key. Documents live in `Document`.
  Both are scoped by `userId` and cascade-delete with the user.
- The browser no longer reads these from localStorage. `src/lib/use-server-state.ts` gives
  components the same `[value, update, hydrated]` API as before, backed by `/api/state`.

### Env variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | `file:./dev.db` locally; a Postgres URL in production |
| `AUTH_SECRET` | Session signing secret — `openssl rand -base64 32` |

`NINEROUTER_*` variables are unchanged.

### Setup (local, SQLite)

```bash
cp .env.example .env.local   # fill AUTH_SECRET; AI_* optional for local 9Router
npm run db:dev:push          # creates prisma/dev/dev.db from prisma/dev/schema.prisma
npm run dev                  # regenerates the SQLite client, then starts Next
```

Then open `/register`, create an account, and you land on the dashboard.

### Local vs production database

Two schemas, one data model:

| File | Provider | Used by |
| --- | --- | --- |
| `prisma/dev/schema.prisma` | SQLite (`prisma/dev/dev.db`) | `npm run dev` — no database server needed |
| `prisma/schema.prisma` | Postgres | `npm run build` / Vercel |

```bash
npm run db:dev:push       # apply local schema changes to the SQLite file
npm run db:dev:studio     # browse the local database
npm run db:dev:generate   # regenerate the client for SQLite (npm run dev does this)
npm run build             # regenerates the client for Postgres
```

Keep the two schema files in sync — the models are identical, only `provider` and the
connection differ. `prisma/migrations/` holds the Postgres migration history;
`prisma/dev/migrations/` is the archived SQLite history (the local workflow uses
`db push`, not migrations).

**Production (Neon/Supabase):** set `DATABASE_URL` to the pooled URL and run
`npm run db:migrate:deploy` once against the **direct** (non-pooled) URL — Neon's pooler
cannot run migrations. Full walkthrough in [DEPLOY.md](./DEPLOY.md).

### Importing old local data

Accounts created before Phase 5 kept data in the browser. The dashboard has a one-time
**Import my local data** button that posts the old keys to `/api/import-local`. Existing
account rows are never overwritten — only missing keys are inserted.

---

## Spaced repetition, weak spots and progress

### Reviewing cards (SM-2 style)

Every flashcard now carries a schedule: `dueAt`, `intervalDays`, `ease`, `reps`,
`lapses`. In the Flashcards page, **Review due today** runs a session over every card
that is due (all sets plus the Weak spots deck). After revealing the answer you rate it:

| Rating | Effect |
| --- | --- |
| Again | resets reps, counts a lapse, returns in 10 minutes, ease −0.2 (floor 1.3) |
| Hard | interval × 1.2 (min 1 day), ease −0.15 |
| Good | 1 day → 3 days → interval × ease |
| Easy | 2 days → 5 days → interval × ease × 1.3, ease +0.15 (cap 3.2) |

Intervals are capped at 365 days. The maths lives in `src/lib/srs.ts` as pure
functions and is covered by unit tests.

### Weak spots deck

When a quiz finishes, every question answered incorrectly becomes a flashcard in a
single **Weak spots** deck (question on the front, correct answer plus the explanation on
the back). Repeated misses keep the card's identity and schedule instead of duplicating
it. The deck appears on the Flashcards page and takes part in review sessions.

### Progress page

`/dashboard/progress` shows study streak, cards reviewed per day (14-day bar chart), quiz
score trend (line chart) and the weakest quiz topics by average score. The dashboard
overview shows **Due today** and **Study streak** alongside the existing counts.

### Tests

```bash
npm test          # vitest run — scheduling and progress maths
npm run test:watch
```

25 unit tests cover interval growth, the ease floor/cap, lapse handling, due detection,
streaks (including gaps and "ended yesterday"), daily buckets, the 120-entry review log
cap and weakest-topic ranking.

---

## Hardening, configuration and deployment

### AI provider is env-configurable

The gateway used to be 9Router-only. Any OpenAI-compatible endpoint now works, and the
`AI_*` variables take precedence over the legacy `NINEROUTER_*` names:

| Variable | Purpose |
| --- | --- |
| `AI_BASE_URL` | OpenAI-compatible base URL, e.g. `https://api.openai.com/v1` |
| `AI_MODEL` | Primary model |
| `AI_API_KEY` | Server-side key (optional for a local gateway) |
| `AI_FALLBACK_MODELS` | Comma-separated models retried on upstream 5xx |

If only `NINEROUTER_*` is set, nothing changes. `src/lib/config.ts` resolves both,
`src/lib/ai.ts` is still the only module that talks to a model, and it is never imported
by a client component.

### Rate limits and request caps

Every AI route goes through `guardAi` in `src/lib/guard.ts`:

- 64 KB request body cap (`413` with a plain message).
- 30 requests/minute per IP, applied before auth so unauthenticated floods are cheap.
- 20 requests/minute per signed-in user.
- `429` responses carry `Retry-After` and a human message.

Counters live in Upstash Redis when `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` are set (shared across serverless instances); without them
`src/lib/rate-limit.ts` falls back to per-process memory, which is exact for one Node
process and only a coarse abuse guard on serverless. Redis errors fall back to memory
rather than failing the request.

### Safe errors and input handling

`failureResponse` logs upstream status and body server-side and returns only a fixed,
non-revealing message. Provider URLs, keys, stack traces and upstream JSON never reach
the browser. `field()` strips control characters and caps length; every route caps its
own input (24k characters of notes, 40 chat messages, 20 cards, 15 questions, 8 planner
subjects).

### Health check

`GET /api/health` — public, no secrets, `200` when the database responds and the AI
provider is configured, `503` otherwise. Response includes `uptimeSeconds` and
`latencyMs`; suitable for Vercel/UptimeRobot probes.

### Accessibility

- Global `:focus-visible` outline on links, buttons and `role="button"` elements.
- `prefers-reduced-motion` disables the flip/stream animations.
- Every input has a label or `aria-label` (chat composer, planner subject rows).
- Charts carry `role="img"` with a text summary in `aria-label`.
- Errors use `role="alert"`.

### Tests

```bash
npm test                      # 25 unit tests (SM-2 + progress maths)
npm run test:e2e              # Playwright smoke suite
npm run test:e2e:ui           # interactive runner
```

Playwright covers register/login/logout, wrong password, protected-route redirect,
duplicate email, chat, summarizer, flashcards (generate + grade), quiz (score + weak
spots), planner and document upload → summarise-from-document. It creates a fresh
`pw-*@studymate.test` account per test, so it is safe against a preview deployment:

```bash
PLAYWRIGHT_BASE_URL=https://your-preview.vercel.app npx playwright test
```

Requires a running app and a reachable AI provider. First run: `npx playwright install chromium`.

### Deploying

See **[DEPLOY.md](./DEPLOY.md)** for the full Vercel + Postgres walkthrough, every
required env variable, the SQLite → Postgres migration steps, health verification and
known production limits. Short version: localhost 9Router does not work in production —
point `AI_BASE_URL` at a hosted OpenAI-compatible provider.
