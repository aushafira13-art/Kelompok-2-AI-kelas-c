# Phase 0 — Repository inspection

Date: 2026-12-01
Repository: `Kelompok-2-AI-kelas-c`
Branch: `main`, tracking `origin/main`, 1 commit (`aca953b Initial commit`)
Remote: `https://github.com/aushafira13-art/Kelompok-2-AI-kelas-c.git`

## 1. What existed before this work

```
Kelompok-2-AI-kelas-c/
  README.md   (23 bytes: "# Kelompok-2-AI-kelas-c")
```

No application code, no package manifest, no lockfile, no CI config, no `.env` files.
Nothing of value to preserve beyond the README and the Git history, both left untouched.

## 2. Toolchain found on the machine

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | v26.13.1 | |
| npm | 11.20.0 | |
| pnpm | 12.15.0 | workspace manager used for this project |
| git | 2.50.1 | |
| wrangler | 4.170.0 | via `npx`, not installed globally |
| supabase CLI | 3.4.0 | via `npx supabase@latest`, not installed globally |
| bun | — | not installed, not used |

## 3. Missing external accounts and credentials

Nothing in this list is invented or faked anywhere in the code. Every feature that
depends on one of these degrades explicitly and says so in the UI.

| Credential | Used by | Current state |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | web app | missing → auth forms render a configuration notice and never fake a session |
| `VITE_SUPABASE_ANON_KEY` | web app | missing → same |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Worker | missing |
| `SUPABASE_SERVICE_ROLE_KEY` | Worker only | missing; must never reach the browser |
| `AI_API_KEY` | Worker AI route | missing → AI endpoint must return a configuration error, not mock tasks |
| `MIDTRANS_SERVER_KEY` | Worker payment route | missing; payments stay disabled |
| Midtrans sandbox account | payments | not created |
| Cloudflare account | deploy | not connected |
| Supabase project | database | not created |

## 4. Conflicts with existing files

None. The repository contained a single placeholder README. All new work is isolated
under `teamsync/`, so group files outside that directory are untouched.

## 5. Plan adopted

| Phase | Scope | State |
| --- | --- | --- |
| 1 | Foundation: workspace, design system, public pages, bilingual UI, auth screens, tests | done |
| 2 | Supabase schema + RLS + auth wiring, Hono Worker on Cloudflare | next, needs credentials |
| 3 | Core product: workspaces, projects, tasks, kanban, calendar, meetings, dashboard, notifications | pending |
| 4 | AI task generator (server-side, Zod-validated, review before save) | pending |
| 5 | Subscription model + Midtrans sandbox | pending |
| 6 | Full test pass, responsive/a11y audit, Cloudflare deploy, docs | pending |

Deployment target: Cloudflare Pages for `apps/web`, Cloudflare Workers for `apps/api`.
