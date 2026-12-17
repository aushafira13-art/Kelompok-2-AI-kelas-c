# Phase 5 — Monetization and subscription

**Status: PARTIALLY COMPLETED** — plans, limits, checkout, webhook verification, idempotency,
cancellation and the full UI exist and are tested; no live Midtrans transaction has been run
because no sandbox keys are configured. Nothing here fakes a successful payment.

## Plans and limits

Single source of truth for limits is the database (`public.plan_limits`), so the API and RLS agree:

| Plan | Price (monthly / yearly) | Workspaces | Members | AI |
| --- | --- | --- | --- | --- |
| Free | Rp0 | 2 | 5 | no |
| Pro | Rp29.000 / Rp23.000 per month billed yearly (Rp278.400) | 20 | 20 | yes |
| Organization | Rp99.000 / Rp79.000 per month billed yearly (Rp950.400) | unlimited | 100 | yes |

Amounts live in `apps/api/src/lib/midtrans.ts` (`planCatalog` / `planAmount`) and are re-derived on
the server for both checkout and webhook verification — a client can never choose a price.
`apps/web/src/pages/public/PricingPage.tsx` mirrors the same numbers for display.

## Checkout flow
1. Owner opens **Settings → Plan**, picks a plan and interval.
2. `POST /api/billing/:workspaceId/checkout` (owner only) computes the amount server-side, creates a
   Midtrans Snap transaction with `custom_field1 = plan` and `custom_field2 = workspace_id`,
   stores `provider_ref = order_id` on a `pending` subscription row, and returns the Snap token +
   redirect URL. The browser only ever sees the redirect URL.
3. Midtrans redirects back to `/app/w/:id/settings?checkout=finish`; the plan shown in the UI comes
   from the database, not from the query string.

## Webhook (`POST /webhooks/midtrans`)
- Public route (no session): authenticity comes from the SHA-512 signature
  `order_id + status_code + gross_amount + server_key`, compared in constant time.
- Invalid signature → `401 invalid_signature`. Malformed payload → `422`.
- Idempotency: each notification is inserted into `webhook_events` with
  `unique (provider, event_id)`; a replay returns `{ received: true, duplicate: true }` and changes
  nothing.
- On `settlement` / accepted `capture`: the amount is checked against the server catalogue
  (monthly = 30 days, yearly = 365 days) before `subscriptions` and `workspaces.plan` are updated
  with the service-role client. A mismatch is logged and ignored.
- `pending`, `expire`, `cancel`, `deny`, `failure` map to `pending`, `expired`, `canceled`,
  `past_due` on the subscription; the workspace plan is untouched.
- Downgrade: `POST /api/billing/:workspaceId/cancel` (owner) marks the subscription `canceled` and
  returns the workspace to Free. A confirmation dialog explains the consequences.
- Users can never write `workspaces.plan`: the `guard_workspace_plan` trigger raises
  `plan_change_requires_billing` for any request carrying a user JWT (verified in the RLS suite).

## UI
- `features/billing/PlanCard.tsx` in workspace settings: current plan + status, limits, monthly /
  yearly toggle, upgrade buttons, cancellation dialog, and an explicit notice when
  `MIDTRANS_SERVER_KEY` is missing.
- Pricing page keeps its Phase 1 layout, with the updated prices and plan comparison table.

## Verification
- `apps/api/src/billing.test.ts` → signature scheme, constant-time comparison, catalogue amounts,
  `503` without a server key, `401` on a forged signature, `422` on malformed payloads, `401` for
  unauthenticated billing calls.
- `pnpm --filter @teamsync/api test` → 28/28.
- `node supabase/tests/rls.test.mjs` → 19/19, including “subscription is member-readable and
  billing-only to change”.
- Web typecheck, lint, tests (12/12) and production build clean.

## Required to go live
```
MIDTRANS_SERVER_KEY=SB-Mid-server-...      # wrangler secret put MIDTRANS_SERVER_KEY
MIDTRANS_CLIENT_KEY=SB-Mid-client-...      # optional for Snap redirect flow
MIDTRANS_IS_PRODUCTION=false               # sandbox until you flip it
```
Then set the payment notification URL in the Midtrans dashboard to
`https://<worker-host>/webhooks/midtrans` and finish URL to your app origin.

## Limitations
- No live sandbox transaction was executed (no keys); the Snap request shape follows the documented
  `/snap/v1/transactions` contract and is covered by unit tests, not by a real HTTP round-trip.
- There is no recurring auto-charge: yearly/monthly are one-off Snap transactions, so renewal is a
  manual re-purchase. Midtrans subscriptions or a scheduled job would be the next step.
- Downgrade is immediate rather than end-of-period.
