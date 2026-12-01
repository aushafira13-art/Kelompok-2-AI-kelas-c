# TeamSync

**One Workspace. Better Collaboration.**

A bilingual (English / Bahasa Indonesia) SaaS workspace for student teams: projects,
tasks, kanban, calendar, meeting scheduling, notifications and analytics — with an
AI task generator.

> Current state: **Phase 1 complete** — public site, design system, bilingual UI and
> authentication screens. The database, API worker and authenticated app are Phase 2+.
> Nothing is faked: pages that need Supabase or an AI key show a configuration notice
> instead of pretending to work.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript 5.9 (strict), Vite 8, Tailwind CSS v4 |
| Routing / data | React Router 7, TanStack Query 5 |
| Forms / validation | React Hook Form 7, Zod 4 |
| i18n | react-i18next, `en` + `id`, persisted in `localStorage` |
| Icons / feedback | Lucide React, Sonner |
| Tests | Vitest 5, Testing Library, jsdom |
| Backend (Phase 2) | Cloudflare Workers, Hono, Zod |
| Database (Phase 2) | Supabase Postgres, Auth, Storage, Row Level Security |
| Payments (Phase 5) | Midtrans Sandbox, server-side + verified webhooks |

## Structure

```
teamsync/
  apps/
    web/                 # Vite + React app (this phase)
      src/
        components/      # ui/ layout/ shared/
        pages/public/    # landing, features, pricing, faq, auth, 404
        lib/             # env, i18n, validation, utils
        locales/         # en.json, id.json
        test/            # vitest setup
    api/                 # Hono worker (Phase 2)
  supabase/              # migrations + seed (Phase 2)
  docs/                  # phase-0 report, design system, architecture
  .env.example
```

## Run locally

```bash
cd teamsync
pnpm install
pnpm --filter @teamsync/web dev      # http://localhost:5173
```

Checks:

```bash
cd teamsync/apps/web
pnpm exec tsc -b     # type check
pnpm lint            # eslint, zero warnings allowed
pnpm test            # vitest
pnpm build           # production build
```

## Configuration

Copy `.env.example` to `.env` and fill only what you have:

| Variable | Scope | Required for |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser | auth, all data |
| `VITE_SUPABASE_ANON_KEY` | browser | auth, all data |
| `SUPABASE_SERVICE_ROLE_KEY` | worker only | server-side writes — never ship to the browser |
| `AI_API_KEY` | worker only | AI task generator |
| `MIDTRANS_SERVER_KEY` | worker only | payments |

Without the Supabase pair the auth forms still validate input, but they refuse to
create a session and say so on screen.

## Routes (Phase 1)

`/` · `/features` · `/pricing` · `/faq` · `/login` · `/register` · `/forgot-password` · `*`

## Roadmap

- **Phase 2** — Supabase schema, RLS policies, auth wiring, Hono worker.
- **Phase 3** — workspaces, projects, tasks, kanban, calendar, meetings, dashboard, notifications.
- **Phase 4** — AI task generator (server-side, Zod-validated, human-reviewed).
- **Phase 5** — subscription plans, Midtrans sandbox.
- **Phase 6** — full test pass, accessibility audit, Cloudflare deployment.

Details: [`docs/architecture.md`](docs/architecture.md),
[`docs/design-system.md`](docs/design-system.md),
[`docs/phase-0-report.md`](docs/phase-0-report.md).
