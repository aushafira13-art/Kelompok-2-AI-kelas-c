# Deployment guide

Nothing in this repository has been deployed. These are the steps to do it yourself.

## 0. Prerequisites
- Node 20+, pnpm 9+
- A Supabase project (free tier is enough)
- A Cloudflare account (Workers + Pages)
- Optional: Midtrans Sandbox account, an OpenAI-compatible AI provider key

## 1. Supabase

1. Create a project, note the **Project URL**, **anon key** and **service role key**.
2. Apply the migrations in order (SQL editor, or `supabase db push` with the CLI linked to the project):
   ```
   supabase/migrations/20261201000100_init.sql
   supabase/migrations/20261201000200_functions.sql
   supabase/migrations/20261201000300_rls.sql
   supabase/migrations/20261201000400_storage.sql
   supabase/migrations/20261201000500_project_members.sql
   ```
   `20261201000100_init.sql` creates the enums, tables, triggers and the `handle_new_user`
   profile trigger; the functions file creates `create_workspace`, `accept_invitation`,
   `workspace_metrics`, `workspace_plan` and the plan guards.
3. Authentication → Providers: enable Email. Turn **Confirm email** on for production.
4. Authentication → URL configuration: Site URL = your web origin, and add
   `https://<your-web-origin>/reset-password` to the redirect allow-list.
5. Storage: the storage migration creates the `avatars` bucket and its policies. Re-run it if the
   bucket is missing.
6. Optional demo data: run `supabase/seed.sql` **only** on a development project — it creates
   demo users and workspaces.
7. Verify the schema locally before deploying: `pnpm test:rls` (PGlite, no Docker needed) → 19/19.

## 2. API worker (Cloudflare Workers)

```bash
cd apps/api
wrangler login
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_ANON_KEY
wrangler secret put SUPABASE_SERVICE_ROLE_KEY   # server only
wrangler secret put AI_API_KEY                  # optional
wrangler secret put MIDTRANS_SERVER_KEY         # optional
wrangler secret put MIDTRANS_CLIENT_KEY         # optional
```

Non-secret values live in `wrangler.toml` under `[vars]` — set production values before deploying:

```toml
[vars]
ENVIRONMENT = "production"
APP_ORIGIN = "https://your-web-origin"
MIDTRANS_IS_PRODUCTION = "false"   # "true" only when you leave sandbox
```

Then:

```bash
pnpm --filter @teamsync/api build   # wrangler deploy --dry-run, sanity check
pnpm --filter @teamsync/api deploy  # wrangler deploy
```

CORS only allows `APP_ORIGIN`, so set it before the first browser call.

## 3. Web app (Cloudflare Pages)

```bash
cd apps/web
VITE_SUPABASE_URL=https://<project>.supabase.co \
VITE_SUPABASE_ANON_KEY=<anon-key> \
VITE_API_BASE_URL=https://teamsync-api.<subdomain>.workers.dev \
pnpm build
wrangler pages deploy dist --project-name teamsync
```

- Only `VITE_*` variables reach the bundle. Never put the service role key, AI key or Midtrans
  server key in a `VITE_` variable.
- `public/_redirects` contains `/* /index.html 200` so client-side routes survive a refresh.
- Set the same `VITE_*` values as Pages environment variables if you build in CI.

## 4. Post-deploy checklist

| Check | Expected |
| --- | --- |
| `GET https://<api>/health` | `{"ok":true,...}` with no missing keys |
| Register + confirm email | Profile row created by trigger |
| Create workspace | Lands on `/app/w/:id`, owner role |
| Invite a member | Copyable link, accept flow works, role enforced |
| Free plan limits | 3rd workspace / 6th member rejected with a clear error |
| `/app` in a private window | Redirects to `/login`, not a blank page |
| Midtrans dashboard → notification URL | `https://<api>/webhooks/midtrans` |
| Test notification | `POST` with a valid signature flips the plan; replay returns `duplicate: true` |
| AI endpoints on Free | `402 plan_required`; on Pro without a key `503 ai_not_configured` |

## 5. Rolling back
Migrations are additive; to revert a deploy, redeploy the previous Worker/Pages version. Plan
changes made by a webhook are data, not schema — revert them in `subscriptions` / `workspaces.plan`
if a test payment was misapplied.

## 6. Secrets policy
- `.env`, `.dev.vars` are git-ignored; `.env.example` / `.dev.vars.example` contain placeholders only.
- The service role key is used exclusively in `apps/api` (`adminClient`) for auth admin calls,
  verified webhooks and billing writes. It is never returned to a client.
