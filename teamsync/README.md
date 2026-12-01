# TeamSync

**One Workspace. Better Collaboration.**

A bilingual (English / Bahasa Indonesia) SaaS workspace for student teams: workspaces, projects,
kanban tasks, comments, calendar, meeting scheduling, notifications, AI assistance and Midtrans
subscriptions.

> **Honest status.** The code is feature-complete for Phases 1–6 and all local gates pass, but no
> external service is provisioned: no Supabase project, no AI key, no Midtrans key, and nothing has
> been deployed. Pages that need those services show a configuration notice instead of pretending to
> work. See `docs/phase-6-report.md` for the exact test results and limitations.

## Phase status

| Phase | Status | Notes |
| --- | --- | --- |
| 1 — Public site, design system, auth UI | COMPLETED | `docs/phase-0-report.md`, `docs/design-system.md` |
| 2 — Backend foundation (Supabase, RLS, Hono API) | PARTIALLY COMPLETED | Verified on PGlite; no hosted project |
| 3 — Core product (workspaces, projects, tasks, board, calendar, notifications) | COMPLETED | `docs/phase-3-report.md` |
| 4 — AI (task generator, workload, summary) | PARTIALLY COMPLETED | Needs `AI_API_KEY`; `docs/phase-4-report.md` |
| 5 — Monetization (plans, checkout, webhook) | PARTIALLY COMPLETED | Needs Midtrans keys; `docs/phase-5-report.md` |
| 6 — QA, optimisation, deployment prep | COMPLETED | Not deployed; `docs/phase-6-report.md` |

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript 5.9 (strict), Vite 8, Tailwind CSS v4 |
| Routing / data | React Router 7, TanStack Query 5 |
| Forms / validation | React Hook Form 7, Zod 4 |
| i18n | react-i18next, `en` + `id`, persisted in `localStorage` |
| Icons / feedback | Lucide React, Sonner |
| Tests | Vitest 5, Testing Library, jsdom, PGlite for SQL |
| Backend | Cloudflare Workers, Hono 4, Zod |
| Database | Supabase Postgres, Auth, Storage, Row Level Security |
| Payments | Midtrans Snap (sandbox), signature-verified webhook |

## Structure

```
teamsync/
  apps/
    web/                      # Vite + React app
      src/
        components/           # ui/ layout/ shared/
        features/             # auth, workspaces, notifications, ai, billing
        pages/public/         # landing, features, pricing, faq, auth, 404
        pages/app/            # dashboard, projects, board, calendar, members, settings
        lib/                  # env, i18n, api client, supabase client, utils
        locales/              # en.json, id.json
    api/                      # Hono worker
      src/
        routes/               # profile, workspaces, projects, tasks, meetings, notifications, ai, billing
        lib/                  # db, http, tokens, ai, midtrans
        middleware/auth.ts
  supabase/
    migrations/               # 5 migrations, applied in filename order
    seed.sql                  # demo data for development only
    tests/rls.test.mjs        # 19 RLS/authorization checks on PGlite
  docs/                       # phase reports, design system, architecture, deployment
```

## Run locally

```bash
cd teamsync
pnpm install
cp .env.example .env                       # fill what you have
cp apps/api/.dev.vars.example apps/api/.dev.vars

pnpm dev          # web  → http://127.0.0.1:5173
pnpm dev:api      # api  → http://127.0.0.1:8787
```

Without credentials the UI is fully navigable but the app shows configuration notices; that is the
intended degraded state, not a bug.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | web | Browser client (anon key is public by design) |
| `VITE_API_BASE_URL` | web | Worker base URL, e.g. `http://localhost:8787` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | api | User-scoped client (RLS applies) |
| `SUPABASE_SERVICE_ROLE_KEY` | api | **Server only.** Auth admin, verified webhooks, billing writes |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | api | Any OpenAI-compatible provider |
| `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION` | api | Snap checkout + webhook |
| `APP_ORIGIN` | api | CORS origin and Midtrans finish URL |

`.env` and `.dev.vars` are git-ignored. Never put a server key behind a `VITE_` prefix.

## Checks

```bash
pnpm typecheck      # both apps, tsc --noEmit
pnpm lint           # eslint, zero warnings
pnpm test           # web + api vitest suites
pnpm test:rls       # 19 SQL/RLS checks on PGlite (no Docker needed)
pnpm build          # web production build
pnpm build:api      # wrangler dry-run bundle
```

## API surface

```
GET  /health
GET  /api/me                                   PATCH /api/me
GET  /api/workspaces                           POST /api/workspaces
PATCH/DELETE /api/workspaces/:id
GET  /api/workspaces/:id/members               PATCH/DELETE /api/workspaces/:id/members/:userId
GET/POST /api/workspaces/:id/invitations
POST /api/invitations/accept
GET/POST /api/projects                         PATCH/DELETE /api/projects/:id
GET/PUT /api/projects/:id/members
GET/POST /api/tasks                            PATCH/DELETE /api/tasks/:id
GET/POST /api/tasks/:id/comments
GET/POST /api/meetings                         PATCH/DELETE /api/meetings/:id
GET/PUT /api/meetings/:id/availability
GET  /api/notifications                        POST /api/notifications/:id/read
POST /api/notifications/read-all
POST /api/ai/tasks | /api/ai/workload | /api/ai/summary        (Pro+)
GET  /api/billing/:workspaceId                 POST /api/billing/:workspaceId/checkout
POST /api/billing/:workspaceId/cancel
POST /webhooks/midtrans                        (signature-verified, idempotent)
```

## Plans

| Plan | Price | Workspaces | Members | AI |
| --- | --- | --- | --- | --- |
| Free | Rp0 | 2 | 5 | no |
| Pro | Rp29.000/bln · Rp278.400/tahun | 20 | 20 | yes |
| Organization | Rp99.000/bln · Rp950.400/tahun | unlimited | 100 | yes |

Limits live in the `plan_limits` SQL function so the API, UI and RLS agree. Prices are defined once
in `apps/api/src/lib/midtrans.ts` (`planCatalog`) and mirrored on the pricing page.

## Deployment

See `docs/deployment.md`. Nothing is deployed, pushed or published yet — that requires explicit
authorization.
