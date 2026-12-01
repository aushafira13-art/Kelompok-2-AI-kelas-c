import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { adminClient } from "../lib/db";
import { fail, failFromDb } from "../lib/http";
import {
  createSnapTransaction,
  midtransConfigured,
  midtransSignature,
  planAmount,
  signatureMatches,
  type BillingInterval,
  type PaidPlan,
} from "../lib/midtrans";
import { uuidSchema } from "../schemas";
import { parseBody, requireMember } from "./helpers";

export const billingRoutes = new Hono<AppEnv>();

const checkoutSchema = z.object({
  plan: z.enum(["pro", "organization"]),
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
});

billingRoutes.get("/:workspaceId", async (c) => {
  const workspaceId = c.req.param("workspaceId");
  if (!uuidSchema.safeParse(workspaceId).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const member = await requireMember(c, workspaceId);
  if (!member.ok) return member.response;

  const db = c.get("db");
  const { data: workspace, error: workspaceError } = await db
    .from("workspaces")
    .select("plan")
    .eq("id", workspaceId)
    .maybeSingle();
  if (workspaceError) return failFromDb(c, workspaceError);
  if (!workspace) return fail(c, 404, "not_found", "Workspace not found.");

  const [{ data: subscription, error }, { data: limits, error: limitsError }] = await Promise.all([
    db
      .from("subscriptions")
      .select("plan, status, provider, current_period_start, current_period_end")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    db.rpc("plan_limits", { p: workspace.plan }),
  ]);
  if (error) return failFromDb(c, error);
  if (limitsError) return failFromDb(c, limitsError);

  return c.json({
    plan: workspace.plan,
    limits: limits?.[0] ?? null,
    subscription: subscription ?? { plan: workspace.plan, status: "active", provider: "midtrans" },
    billing_configured: midtransConfigured(c.env),
    prices: {
      pro: { monthly: planAmount("pro", "monthly"), yearly: planAmount("pro", "yearly") },
      organization: {
        monthly: planAmount("organization", "monthly"),
        yearly: planAmount("organization", "yearly"),
      },
    },
  });
});

billingRoutes.post("/:workspaceId/checkout", async (c) => {
  const workspaceId = c.req.param("workspaceId");
  if (!uuidSchema.safeParse(workspaceId).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const member = await requireMember(c, workspaceId, ["owner"]);
  if (!member.ok) return member.response;

  const parsed = await parseBody(c, checkoutSchema);
  if (!parsed.ok) return parsed.response;

  if (!midtransConfigured(c.env)) {
    return fail(
      c,
      503,
      "billing_not_configured",
      "Payments are not configured on this server. Set MIDTRANS_SERVER_KEY to enable checkout.",
    );
  }

  const { data: workspace, error: workspaceError } = await c
    .get("db")
    .from("workspaces")
    .select("plan")
    .eq("id", workspaceId)
    .maybeSingle();
  if (workspaceError) return failFromDb(c, workspaceError);
  if (!workspace) return fail(c, 404, "not_found", "Workspace not found.");

  const plan = parsed.data.plan as PaidPlan;
  const interval = parsed.data.interval as BillingInterval;
  const amount = planAmount(plan, interval);
  const orderId = `ts-${workspaceId.slice(0, 8)}-${Date.now().toString(36)}`;

  const snap = await createSnapTransaction(c.env, {
    orderId,
    amount,
    itemName: `TeamSync ${plan} (${interval})`,
    customerEmail: c.get("user").email,
    finishUrl: `${c.env.APP_ORIGIN}/app/w/${workspaceId}/settings?checkout=finish`,
    custom: { plan, workspaceId },
  });
  if (!snap.ok) return fail(c, 502, "billing_failed", snap.message);

  const admin = adminClient(c.env);
  const { error } = await admin.from("subscriptions").upsert(
    {
      workspace_id: workspaceId,
      plan: workspace.plan,
      status: "pending",
      provider: "midtrans",
      provider_ref: orderId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "workspace_id" },
  );
  if (error) return failFromDb(c, error);

  return c.json({ order_id: orderId, token: snap.token, redirect_url: snap.redirectUrl, amount, plan, interval });
});

billingRoutes.post("/:workspaceId/cancel", async (c) => {
  const workspaceId = c.req.param("workspaceId");
  if (!uuidSchema.safeParse(workspaceId).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const member = await requireMember(c, workspaceId, ["owner"]);
  if (!member.ok) return member.response;

  const admin = adminClient(c.env);
  const now = new Date().toISOString();
  const { error } = await admin
    .from("subscriptions")
    .update({ status: "canceled", current_period_end: now, updated_at: now })
    .eq("workspace_id", workspaceId);
  if (error) return failFromDb(c, error);

  // Plan changes are billing-only: the workspace guard trigger blocks them from user sessions.
  const { error: workspaceError } = await admin.from("workspaces").update({ plan: "free" }).eq("id", workspaceId);
  if (workspaceError) return failFromDb(c, workspaceError);

  return c.json({ plan: "free", status: "canceled" });
});

/**
 * Midtrans HTTP notification. Public route: authenticity comes from the SHA-512 signature,
 * never from the caller's session. Amount and plan are re-derived server-side.
 */
export const midtransWebhook = new Hono<AppEnv>();

midtransWebhook.post("/", async (c) => {
  if (!c.env.MIDTRANS_SERVER_KEY) return fail(c, 503, "billing_not_configured", "Payments are not configured.");

  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return fail(c, 400, "invalid_json", "Notification body must be JSON.");
  }

  const parsed = z
    .object({
      order_id: z.string().min(1).max(120),
      status_code: z.string().min(1).max(10),
      gross_amount: z.string().min(1).max(20),
      signature_key: z.string().min(1).max(256),
      transaction_status: z.string().min(1).max(40),
      transaction_id: z.string().min(1).max(120).optional(),
      fraud_status: z.string().max(40).optional(),
      custom_field1: z.string().max(40).optional(),
      custom_field2: z.string().max(40).optional(),
    })
    .safeParse(raw);
  if (!parsed.success) return fail(c, 422, "validation_error", "Unexpected notification payload.");

  const notification = parsed.data;
  const expected = await midtransSignature(
    notification.order_id,
    notification.status_code,
    notification.gross_amount,
    c.env.MIDTRANS_SERVER_KEY,
  );
  if (!signatureMatches(expected, notification.signature_key)) {
    return fail(c, 401, "invalid_signature", "Signature verification failed.");
  }

  const admin = adminClient(c.env);
  const eventId = `${notification.order_id}:${notification.transaction_id ?? notification.status_code}:${notification.transaction_status}`;

  // Idempotency: the unique (provider, event_id) pair makes replays a no-op.
  const { error: insertError } = await admin
    .from("webhook_events")
    .insert({ provider: "midtrans", event_id: eventId, payload: notification });
  if (insertError) {
    if (insertError.code === "23505") return c.json({ received: true, duplicate: true });
    return failFromDb(c, insertError);
  }

  const { data: subscription, error: subscriptionError } = await admin
    .from("subscriptions")
    .select("workspace_id, plan")
    .eq("provider_ref", notification.order_id)
    .maybeSingle();
  if (subscriptionError) return failFromDb(c, subscriptionError);
  if (!subscription) {
    console.error("midtrans_unknown_order", notification.order_id);
    return c.json({ received: true, matched: false });
  }

  const workspaceId = subscription.workspace_id;
  const status = notification.transaction_status;
  const settled =
    (status === "settlement" || status === "capture") && (!notification.fraud_status || notification.fraud_status === "accept");

  const planFromPayload = notification.custom_field1;
  const purchasedPlan: PaidPlan | null =
    planFromPayload === "pro" || planFromPayload === "organization" ? planFromPayload : null;

  if (settled && purchasedPlan) {
    // Re-check the amount against the server-side catalogue before granting anything.
    const { data: workspace, error: workspaceError } = await admin
      .from("workspaces")
      .select("id")
      .eq("id", workspaceId)
      .maybeSingle();
    if (workspaceError) return failFromDb(c, workspaceError);
    if (!workspace) return c.json({ received: true, matched: false });

    const monthly = planAmount(purchasedPlan, "monthly");
    const yearly = planAmount(purchasedPlan, "yearly");
    const amount = Number(notification.gross_amount);
    const periodDays = amount === yearly ? 365 : amount === monthly ? 30 : 0;
    if (periodDays === 0) {
      console.error("midtrans_amount_mismatch", notification.order_id, notification.gross_amount);
      return c.json({ received: true, matched: false });
    }

    const start = new Date();
    const end = new Date(start.getTime() + periodDays * 86_400_000);

    const { error: updateError } = await admin
      .from("subscriptions")
      .update({
        plan: purchasedPlan,
        status: "active",
        provider_ref: notification.order_id,
        current_period_start: start.toISOString(),
        current_period_end: end.toISOString(),
        updated_at: start.toISOString(),
      })
      .eq("workspace_id", workspaceId);
    if (updateError) return failFromDb(c, updateError);

    const { error: workspaceUpdateError } = await admin
      .from("workspaces")
      .update({ plan: purchasedPlan })
      .eq("id", workspaceId);
    if (workspaceUpdateError) return failFromDb(c, workspaceUpdateError);
  } else {
    const mapped =
      status === "pending"
        ? "pending"
        : status === "expire"
          ? "expired"
          : status === "cancel" || status === "deny" || status === "failure"
            ? "canceled"
            : "past_due";
    const { error: statusError } = await admin
      .from("subscriptions")
      .update({ status: mapped, updated_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId);
    if (statusError) return failFromDb(c, statusError);
  }

  return c.json({ received: true, matched: true, plan: purchasedPlan ?? subscription.plan, status });
});
