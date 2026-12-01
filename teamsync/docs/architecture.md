# Architecture (planned, Phase 2+)

Phase 1 ships the web app only. This document records the intended shape of the
backend so the frontend is built against the right contracts.

```
apps/web (Cloudflare Pages)      apps/api (Cloudflare Worker, Hono)
  React 19 + Vite                  routes/  auth-guarded endpoints
  React Router                     middleware/  session + role checks
  TanStack Query  ──────────────►  services/  Supabase admin, AI, Midtrans
  react-hook-form + Zod            validators/  Zod request schemas
  react-i18next (en, id)
        │                                  │
        └────────► Supabase ◄──────────────┘
                   Postgres + Auth + Storage
                   Row Level Security
```

## Database

Migrations in `supabase/migrations/`, seed in `supabase/seed.sql`.

| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id` → `auth.users`, `full_name`, `avatar_url`, `locale` | created by trigger on signup |
| `workspaces` | `id`, `name`, `slug`, `owner_id`, `plan` | slug unique |
| `workspace_members` | `workspace_id`, `user_id`, `role` | PK `(workspace_id, user_id)`, role `owner\|admin\|member` |
| `invitations` | `token`, `email`, `role`, `expires_at`, `accepted_at` | token hashed at rest |
| `projects` | `workspace_id`, `status`, `deadline`, `archived_at` | |
| `tasks` | `project_id`, `assignee_id`, `status`, `priority`, `due_date`, `position` | status `todo\|in_progress\|review\|done` |
| `comments` | `task_id`, `author_id`, `body` | |
| `meetings` | `workspace_id`, `starts_at`, `ends_at`, `created_by` | |
| `meeting_availability` | `meeting_id`, `user_id`, `slot` | unique `(meeting_id, user_id, slot)` |
| `notifications` | `user_id`, `type`, `payload`, `read_at` | |
| `subscriptions` | `workspace_id`, `plan`, `status`, `period_end`, `provider_ref` | |
| `webhook_events` | `provider`, `event_id`, `payload`, `processed_at` | unique `(provider, event_id)` for idempotency |

Conventions: `uuid` PKs, `created_at`/`updated_at` timestamptz with trigger,
FKs `on delete cascade` for child records and `restrict` for owner references,
indexes on every FK plus `(workspace_id, status)` and `(assignee_id, due_date)`.

## Authorization

RLS on every user-facing table. Helper `is_workspace_member(workspace_id, uid)` and
`workspace_role(workspace_id, uid)` as `security definer` functions back the policies.
Roles: owner > admin > member. Cross-workspace reads are impossible because every
policy resolves membership from the row's own `workspace_id`.

## API

Worker endpoints validate with Zod, resolve the Supabase session from the
`Authorization` header, and check role before any write. Responses are
`{ data }` or `{ error: { code, message } }` — never raw database errors.

## AI

`POST /api/ai/tasks` — server-side provider call, JSON-only output, Zod-validated
against the documented task schema, one retry on malformed output, rate limited per
user. Missing `AI_API_KEY` returns a configuration error the UI shows verbatim.
Generated tasks are returned for review and never written to the database by the AI
route itself.

## Payments

`POST /api/payments/checkout` creates a Midtrans transaction server-side.
`POST /api/payments/webhook` verifies the signature, stores the event in
`webhook_events` keyed by `event_id`, and only then updates `subscriptions`.
A browser redirect never grants access.
