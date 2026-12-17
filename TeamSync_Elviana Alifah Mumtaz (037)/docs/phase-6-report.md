# Phase 6 — Testing, optimisation and deployment preparation

**Status: COMPLETED** (local verification). No deployment, publish or push was performed —
rule 11 requires explicit authorization.

## Test results (actual, this run)

| Suite | Command | Result |
| --- | --- | --- |
| Database / RLS | `node supabase/tests/rls.test.mjs` (PGlite) | **19/19 checks passed** |
| API unit + HTTP | `pnpm --filter @teamsync/api test` | **28/28 tests, 4 files** |
| Web unit | `pnpm --filter @teamsync/web test` | **12/12 tests, 4 files** |
| API types | `pnpm --filter @teamsync/api typecheck` | 0 errors |
| Web types | `pnpm --filter @teamsync/web typecheck` | 0 errors |
| Lint | `pnpm --filter @teamsync/web lint` | 0 errors, 0 warnings |
| Web build | `pnpm --filter @teamsync/web build` | success, 331 ms |
| API build | `pnpm --filter @teamsync/api build` | success, 1668 KiB upload (298 KiB gzip) |

### What the tests actually cover
- **RLS (19)**: profile privacy, workspace visibility, member-only task access, assignee must be a
  member, invitations (hidden from members, admin-readable), one-time token bound to the invitee
  email, free-plan workspace cap, free-plan member cap, `plan_change_requires_billing`, owner cannot
  be removed, private notifications, `workspace_metrics` guard, project roster roles, subscription
  read access + billing-only writes + `webhook_events` unreachable from a user session.
- **API (28)**: health/config reporting without leaking values, `503` when Supabase is unconfigured,
  `401` without a bearer token, JSON 404, zod schema fixtures, AI provider resolution, AI request
  shape (JSON mode, auth header), malformed/schema-invalid model output rejected, provider and
  network failures surfaced, Midtrans SHA-512 signature scheme, constant-time comparison, catalogue
  pricing, webhook `503`/`401`/`422`, unauthenticated billing rejection.
- **Web (12)**: locale parity (en/id key-for-key), i18n init, protected-route behaviour when Supabase
  is unconfigured, formatting helpers.

### Browser QA (dev server, Chromium)
- `/`, `/features`, `/pricing`, `/faq`, `/login`, `/register` render with correct titles and content.
- `/app` without credentials shows the configuration notice, not a fake session.
- Pricing page at 375 px: no horizontal overflow (`scrollWidth === clientWidth`), cards stack.
- Public copy now matches the real plan limits (2/5, 20/20, unlimited/100) instead of marketing
  numbers the database would reject.

## Security review
- Secrets: no service-role key, AI key or Midtrans key anywhere in `apps/web`; only `VITE_*` values
  reach the bundle. `.env` / `.dev.vars` are git-ignored; examples hold placeholders.
- Authorization: every workspace route calls `requireMember()` with an optional role allow-list;
  the AI routes additionally check the plan; billing checkout is owner-only; webhooks are
  signature-verified and idempotent.
- Input validation: zod on every request body and query; AI output re-validated with zod before it
  is returned or persisted; webhook amounts re-derived server-side.
- DB writes from user sessions are constrained by RLS plus triggers (assignee, plan guard,
  member cap, owner protection).
- No `dangerouslySetInnerHTML` in the web app.

## Optimisation
- Route-level `React.lazy` + `Suspense` for every page; the initial bundle is 484 kB (153 kB gzip),
  the largest page chunk is the board at 20 kB.
- TanStack Query caching + targeted invalidation (no refetch storms on task moves).
- `loading`, empty and error states on every list and form; buttons disable while pending.
- Accessibility: labelled inputs, `aria-label` on icon-only buttons, `aria-pressed` on toggles,
  focus-visible rings from the design system, dialogs close on Escape, skip link on public pages.

## Deployment preparation
- `apps/api/wrangler.toml` — worker name, `compatibility_date`, non-secret `[vars]`, observability.
- `apps/web/public/_redirects` — SPA fallback for Cloudflare Pages.
- `docs/deployment.md` — Supabase migration order, auth/redirect configuration, secret commands,
  Pages build variables, post-deploy checklist, rollback notes.
- `.env.example` and `apps/api/.dev.vars.example` list every variable with placeholders and mark the
  service-role key as server-only.

## Known limitations (accurate)
1. **No live Supabase project**: Docker is not installed, so migrations/RLS are verified on PGlite
   only. Real Supabase Auth (email delivery, sessions, storage) has not been exercised end to end.
2. **No AI key**: AI endpoints are implemented and unit-tested but no real model call has been made.
3. **No Midtrans keys**: checkout and webhook logic are tested at the signature/payload level; no
   sandbox transaction has been executed.
4. **No deployment**: nothing pushed, published or deployed.
5. Kanban movement uses explicit status controls rather than pointer drag-and-drop.
6. Subscriptions are one-off Snap payments; renewal is manual and downgrade is immediate.
