# Deploying StudyMate

StudyMate is a Next.js 16 app with Auth.js credentials sessions, Prisma, and any
OpenAI-compatible AI provider. This guide covers Vercel + hosted Postgres.

> Nothing here has been run for you. Do not deploy until you have read the
> **Local 9Router will not work in production** section.

---

## 1. What production needs

| Piece | Local dev | Production |
| --- | --- | --- |
| Database | SQLite at `prisma/dev/dev.db` (`prisma/dev/schema.prisma`) | Postgres (Neon, Supabase, RDS…) via `prisma/schema.prisma` |
| AI provider | 9Router on `localhost:20128` | Any hosted OpenAI-compatible API |
| Auth | `AUTH_SECRET` from `.env` | A fresh 32-byte secret |
| File storage | Postgres rows (`Document.text`) | Same — no object storage needed |
| Rate limiting | in-process memory | Upstash Redis (optional, recommended) |

### Local 9Router will not work in production

`http://localhost:20128/v1` points at **your machine**. A Vercel function runs in a
data centre, where `localhost` is that function's own container. Set `AI_BASE_URL` to a
public OpenAI-compatible endpoint (OpenAI, OpenRouter, Together, Groq, or your own
hosted gateway) and set `AI_API_KEY`.

The app fails closed with a generic "AI provider unavailable" message instead of
leaking the URL or key.

---

## 2. Environment variables

Set these in Vercel → Project → Settings → Environment Variables (Production and
Preview). Locally they belong in `.env.local` (git-ignored).

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | `postgresql://USER:PASSWORD@ep-xxx-pooler.region.aws.neon.tech/studymate?sslmode=require` | Use the **pooled** Neon URL |
| `AUTH_SECRET` | yes | `openssl rand -base64 32` | Rotating it signs everyone out |
| `AI_BASE_URL` | yes | `https://api.openai.com/v1` | Must end in `/v1` for most providers |
| `AI_MODEL` | yes | `gpt-4o-mini` | Must support JSON output well |
| `AI_API_KEY` | yes | `sk-…` | Server-side only |
| `AI_FALLBACK_MODELS` | no | `gpt-4o-mini,gpt-4.1-mini` | Comma-separated; tried on 5xx |
| `UPSTASH_REDIS_REST_URL` | no | `https://xxx.upstash.io` | Enables shared rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | no | — | Pair with the URL above |
| `AUTH_URL` | no | `https://your-app.vercel.app` | Inferred from the request when unset |

Legacy `NINEROUTER_*` names still work when the `AI_*` variables are absent.

Never commit `.env`, `.env.local`, or a database file. `.gitignore` covers `.env*`,
`.data/`, `prisma/dev.db` and `prisma/dev/dev.db`.

---

## 3. Database: SQLite locally, Postgres in production

The repository ships two schemas with identical models:

| File | Provider | Used by |
| --- | --- | --- |
| `prisma/schema.prisma` | postgresql | `npm run build`, Vercel, migrations |
| `prisma/dev/schema.prisma` | sqlite | `npm run dev` (file `prisma/dev/dev.db`) |

`prisma/migrations/` contains the Postgres migration (`20261204000000_init`), generated
offline with `prisma migrate diff`. `prisma/dev/migrations/` keeps the original SQLite
history for reference; local development uses `db push`, not migrations.

### Apply the migration to Neon

Neon's pooled endpoint (pgbouncer) cannot run migrations. Use the **direct** connection
string for this one command:

```bash
cd ~/Projects/studymate
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/studymate?sslmode=require" \
  npx prisma migrate deploy
```

Expected output: `1 migration found ... Applying migration 20261204000000_init`.
Verify with `npx prisma migrate status` or in the Neon SQL editor:

```sql
select table_name from information_schema.tables where table_schema = 'public';
-- User, StateDoc, Document, _prisma_migrations
```

### Local development stays on SQLite

```bash
npm run db:dev:push      # sync prisma/dev/schema.prisma → prisma/dev/dev.db
npm run dev              # regenerates the SQLite client, then starts Next
npm run db:dev:studio    # browse local data
```

`npm run build` regenerates the Prisma client from the **Postgres** schema, so run
`npm run dev` (or `npm run db:dev:generate`) again after a production build.

### Vercel build settings

| Setting | Value |
| --- | --- |
| Install Command | `npm ci` |
| Build Command | `npm run build` (runs `prisma generate` first) |
| Output | Next.js default (`.next`) |
| Node version | 20 or newer |

---

## 4. Deploy to Vercel

1. Push the repository to GitHub (the user owns this step — nothing was pushed).
2. Vercel → **Add New… → Project** → import `velinianadia/studymate-ai`.
3. Framework preset: **Next.js**. Leave build settings at the values above.
4. Add every variable from section 2.
5. Deploy.
6. Run the migration from section 3 against the Neon **direct** URL.
7. Open `/api/health` — expect `{"ok":true,"status":"healthy"}`.
8. Register the first account and run one summarize request.

### Neon / Supabase notes

- Use the **pooled** connection string for `DATABASE_URL` (Neon host contains `-pooler`,
  Supabase port `6543`); append `?pgbouncer=true` if Prisma reports prepared statement
  errors.
- Serverless functions open many short-lived connections; pooling is not optional.
- Supabase requires `?sslmode=require`.

---

## 5. Verify the deployment

```bash
curl -s https://your-app.vercel.app/api/health
# {"ok":true,"status":"healthy","checks":{"database":"up","aiProvider":"configured",...}}

PLAYWRIGHT_BASE_URL=https://your-app.vercel.app npx playwright test
```

The Playwright suite creates a fresh account per test, so it is safe to run against a
preview deployment. Delete the `pw-*@studymate.test` accounts afterwards if the
database is shared.

---

## 6. Production limits

- **Request body cap 4.5 MB.** Vercel rejects larger bodies with
  `413 FUNCTION_PAYLOAD_TOO_LARGE` before the handler runs, so the upload limit is **4 MB**
  (`MAX_UPLOAD_BYTES` in `src/lib/documents.ts` and `src/lib/document-client.ts`). Files
  are parsed and stored in Postgres as text; no object storage is involved. Raising the
  cap requires client-side uploads to Vercel Blob or S3.
- **Rate limiting** uses Upstash Redis when `UPSTASH_REDIS_REST_*` is set; otherwise each
  serverless instance keeps its own counters. Redis errors degrade to memory rather than
  failing requests.
- **Function duration.** AI routes export `maxDuration = 120` (Hobby allows up to 300 s
  with Fluid compute); `/api/ai/test` and `/api/documents` use 60 s, `/api/health` 10 s.
  `src/lib/ai.ts` aborts upstream calls at 90 s, so a slow model returns a clean error
  before the platform kills the function.
- **Streaming** works on Vercel: `/api/chat` returns a `text/event-stream` `ReadableStream`
  and is not buffered by the platform.
- **Documents** are truncated at 300k characters for storage and per-request prompt
  budgets. There are no embeddings or retrieval chunks.
- **No email verification or password reset** yet; accounts are email + password only.
- **All AI routes require a session**; there are no anonymous AI endpoints.

---

## 7. Rollback

- Vercel keeps every deployment: **Deployments → … → Promote to Production**.
- Database migrations are forward-only here. Take a Neon/Supabase branch or snapshot
  before `prisma migrate deploy` if a schema change is risky.
- `AUTH_SECRET` rotation invalidates all sessions (users must log in again).
