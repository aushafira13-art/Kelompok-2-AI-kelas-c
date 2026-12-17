# Architecture (as built)

```bash
apps/web (Cloudflare Pages)      apps/api (Cloudflare Worker, Hono)
  React 19 + Vite                  routes/      auth-guarded endpoints
  React Router                     middleware/  bearer token → Supabase user
  TanStack Query  ──────────────►  lib/         db clients, http, tokens, ai, midtrans
  react-hook-form + Zod            schemas.ts   Zod request schemas
  react-i18next (en, id)
        │                                  │
        └────────► Supabase ◄──────────────┘
                   Postgres + Auth + Storage
                   Row Level Security
```

Two Supabase clients in the worker: a **user client** that carries the caller's JWT (every data
query runs under RLS) and a **service-role client** used only for auth admin calls, verified
webhooks and billing writes. The service-role key never leaves the worker.

## Database

Migrations in `supabase/migrations/`, applied in filename order:

| Migration | Contents |
| --- | --- |
| `20261201000100_init.sql` | enums, tables, `updated_at` triggers, `handle_new_user` profile trigger |
| `20261201000200_functions.sql` | `create_workspace`, `accept_invitation`, `workspace_metrics`, `workspace_plan`, `plan_limits`, membership helpers, plan/member guards |
| `20261201000300_rls.sql` | RLS enable + policies for every user-facing table, grants |
| `20261201000400_storage.sql` | `avatars` bucket + storage policies |
| `20261201000500_project_members.sql` | project roster table + policies |

| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id` → `auth.users`, `full_name`, `avatar_url`, `locale` | created by trigger on signup |
| `workspaces` | `id`, `name`, `slug`, `owner_id`, `plan` | slug unique, plan guarded |
| `workspace_members` | `workspace_id`, `user_id`, `role` | PK `(workspace_id, user_id)` |
| `invitations` | `token_hash`, `email`, `role`, `expires_at`, `accepted_at` | raw token never stored |
| `projects` | `workspace_id`, `status`, `deadline`, `archived_at` | |
| `project_members` | `project_id`, `user_id`, `workspace_id` | PK `(project_id, user_id)`, target must be a workspace member |
| `tasks` | `project_id`, `assignee_id`, `status`, `priority`, `due_date`, `estimated_hours` | assignee must be a member |
| `comments` | `task_id`, `author_id`, `body` | author-only delete |
| `meetings` | `workspace_id`, `starts_at`, `ends_at`, `created_by` | |
| `meeting_availability` | `meeting_id`, `user_id`, `slot` | unique `(meeting_id, user_id, slot)` |
| `notifications` | `user_id`, `type`, `payload`, `read_at` | private to the user |
| `subscriptions` | `workspace_id` unique, `plan`, `status`, `provider_ref`, period | member-readable, billing-writable |
| `webhook_events` | `provider`, `event_id`, `payload`, `processed_at` | unique `(provider, event_id)` for idempotency; service role only |

Conventions: `uuid` PKs, `created_at`/`updated_at` timestamptz with trigger, FKs
`on delete cascade` for child records, indexes on every FK plus `(workspace_id, status)` and
`(assignee_id, due_date)`.

## Authorization

RLS on every user-facing table. `is_workspace_member(workspace_id)`, `workspace_role(workspace_id)`
and `current_user_id()` (`security definer`) back the policies. Roles: owner > admin > member.
Cross-workspace reads are impossible because every policy resolves membership from the row's own
`workspace_id`.

API layer repeats the check in `requireMember(c, workspaceId, roles?)` so a route can never rely on
RLS alone for role-specific actions (billing checkout, invitations, roster edits).

## API

Every endpoint validates input with Zod, resolves the Supabase user from the `Authorization`
header, and checks membership/role before writes. Responses are `{ ...data }` or
`{ error: { code, message, details? } }` — database internals are mapped to safe codes in
`lib/http.ts`.

AI routes additionally require the workspace plan to be `pro` or `organization`; the plan is read
from `workspace_plan()`, not from the request.

## AI

`lib/ai.ts` wraps any OpenAI-compatible chat completion with `response_format: json_object`, a 30 s
timeout, and Zod validation of the parsed output. `routes/ai.ts` exposes three endpoints:

- `POST /api/ai/tasks` — drafts tasks from a project brief; nothing is written by the AI route.
- `POST /api/ai/workload` — analyses open tasks vs roster; suggested ids are filtered against real
  rows before returning.
- `POST /api/ai/summary` — project health summary with server-computed overdue ids.

Missing key → `503 ai_not_configured`. Provider failure or invalid JSON → `502 ai_failed`. No
response is ever simulated.

## Payments

`POST /api/billing/:workspaceId/checkout` (owner) computes the amount server-side and creates a
Midtrans Snap transaction, storing `provider_ref = order_id` on a `pending` subscription row.
`POST /webhooks/midtrans` verifies the SHA-512 signature, inserts the notification into
`webhook_events` (unique `event_id` → replays are no-ops), re-checks the amount against the server
catalogue, then updates `subscriptions` and `workspaces.plan` with the service-role client.
A browser redirect never grants access, and `guard_workspace_plan` blocks plan writes from any
user session.
