# Phase 2 — Backend Foundation

Status: **PARTIALLY COMPLETED**

Everything that can be built and tested without a hosted Supabase project and without Docker is done and verified. Live authentication against Supabase Auth could not be executed: no project credentials exist and no local Docker stack is available. Nothing was faked to hide that.

## Phase 1 audit

| Area | State |
| --- | --- |
| Marketing pages (`/`, `/features`, `/pricing`, `/faq`) | Complete, bilingual, responsive, browser-verified |
| Auth screens (`/login`, `/register`, `/forgot-password`) | Complete UI + validation; now wired to Supabase Auth |
| Design tokens, brand, typography | Complete (`docs/design-system.md`) |
| i18n (en/id) | Complete, key-parity test enforces it |
| Tests | 9 → 12 web tests passing |
| Build | `pnpm build` passes (main chunk 461 kB) |
| Missing before Phase 2 | No database, no API, no real sessions, no protected routes |

## Implemented

### Database (`supabase/migrations`)
- `20261201000100_init.sql` — enums (`workspace_role`, `project_status`, `task_status`, `task_priority`, `meeting_status`, `invitation_status`, `plan_tier`, `subscription_status`) and 12 tables: `profiles`, `workspaces`, `workspace_members`, `invitations`, `projects`, `tasks`, `comments`, `meetings`, `meeting_availability`, `notifications`, `subscriptions`, `webhook_events`.
- `20261201000200_functions.sql` — `current_user_id()`, `set_updated_at()` triggers, membership helpers, plan limits, `create_workspace`, `accept_invitation`, `workspace_metrics`, assignee validation, notification trigger, plan-guard trigger.
- `20261201000300_rls.sql` — RLS enabled on every table with policies for reads/writes per role; `webhook_events` restricted to the service role.
- `20261201000400_storage.sql` — `avatars` bucket (public read, 2 MB, png/jpeg/webp) with per-user folder policies.
- `supabase/seed.sql` — demo workspace "Tim Riset UX", 3 users, 1 project, 6 tasks, 2 comments, 1 meeting, 5 notifications.
- `supabase/config.toml` — CLI stack configuration (ports, auth redirects, storage limit).

### API (`apps/api`, Cloudflare Workers + Hono)
- `src/index.ts` — CORS bound to `APP_ORIGIN`, `/health` reporting missing bindings, 503 guard when unconfigured, `/api/*` behind `requireAuth`.
- `src/middleware/auth.ts` — Bearer token verified via `auth.getUser`; 401 `missing_token` / `invalid_token`.
- `src/lib/db.ts` — user-JWT client (RLS-scoped) plus service-role client reserved for admin operations.
- `src/lib/http.ts` — `{ error: { code, message, details? } }` envelope and DB-error mapping.
- `src/routes/workspaces.ts` — list/create/read/update/delete workspaces, metrics, members, role changes, removals, invitations (32-byte token, SHA-256 hash stored, 7-day expiry), `POST /api/invitations/accept`.
- `src/routes/profile.ts` — `GET/PATCH /api/me`.
- `src/schemas.ts` — zod validation for every request body; invites and member updates cannot grant `owner`.
- `wrangler.toml`, `tsconfig.json`, `.dev.vars.example`.

### Web auth and app shell
- `src/lib/supabase.ts` — client created only when `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` exist.
- `src/features/auth/AuthProvider.tsx` — session persistence, profile query, sign in/up/out, password reset, password update.
- `src/features/auth/ProtectedRoute.tsx` — loading state, credential notice, redirect to `/login`.
- `src/pages/app/` — `AppLayout`, `WorkspacesPage` (list + create), `WorkspaceLayout` (sidebar), `OverviewPage` (metrics, members, invite form with copyable link), `InviteAcceptPage`.
- `src/pages/public/ResetPasswordPage.tsx` — recovery link → new password.
- Login/Register/Forgot pages now call real Supabase methods and render localized errors; registration shows a "check your inbox" state when email confirmation is on.

## Tests executed (real output)

| Command | Result |
| --- | --- |
| `node supabase/tests/rls.test.mjs` | **17/17 checks passed** (anon isolation, membership isolation, role permissions, invite single-use, plan caps, plan tampering, notification privacy, metrics guard) |
| Seed load in fresh PGlite | profiles 3, workspaces 1, members 3, projects 1, tasks 6, comments 2, meetings 1, notifications 5 |
| `pnpm --filter @teamsync/api typecheck` | clean |
| `pnpm --filter @teamsync/api test` | **11 passed** |
| `pnpm --filter @teamsync/api build` | `wrangler deploy --dry-run` succeeds |
| `pnpm --filter @teamsync/web typecheck` | clean |
| `pnpm --filter @teamsync/web lint` | clean (`--max-warnings 0`) |
| `pnpm --filter @teamsync/web test` | **12 passed** (4 files) |
| `pnpm --filter @teamsync/web build` | built, main chunk 461.19 kB |
| Browser `/app` without credentials | shows "Authentication is not connected yet" + back link, no fake session |

## External configuration still required

1. Supabase project URL, anon key, service role key (hosted project or `npx supabase start` with Docker).
2. Run `supabase db push` (or apply the four migrations) and optionally `supabase db seed`.
3. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` in `apps/web/.env`; set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in `apps/api/.dev.vars`.
4. Configure Auth redirect URLs for `/reset-password` and `/login`.

## Known limitations

- RLS verified against PGlite (real Postgres engine) but not against a hosted Supabase project with the `auth` schema.
- Supabase Auth flows (sign-up confirmation emails, recovery emails) cannot be exercised without a project; only error mapping and route guards are unit-tested.
- No `supabase start` run: Docker is not installed on this machine.
