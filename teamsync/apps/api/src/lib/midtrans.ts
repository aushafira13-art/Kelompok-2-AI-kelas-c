import type { Env } from "../env";

export type PaidPlan = "pro" | "organization";
export type BillingInterval = "monthly" | "yearly";

export const planCatalog = {
  pro: { monthly: 29_000, yearly: 278_400, label: "TeamSync Pro" },
  organization: { monthly: 99_000, yearly: 950_400, label: "TeamSync Organization" },
} as const;

export function planAmount(plan: PaidPlan, interval: BillingInterval) {
  return planCatalog[plan][interval];
}

export type SnapResult =
  | { ok: true; token: string; redirectUrl: string }
  | { ok: false; message: string };

export function midtransConfigured(env: Env) {
  return Boolean(env.MIDTRANS_SERVER_KEY);
}

function snapBase(env: Env) {
  return env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com/snap/v1"
    : "https://app.sandbox.midtrans.com/snap/v1";
}

/** Creates a Snap transaction. The amount is computed server-side, never taken from the client. */
export async function createSnapTransaction(
  env: Env,
  input: {
    orderId: string;
    amount: number;
    itemName: string;
    customerEmail?: string | null;
    finishUrl: string;
    custom?: { plan: string; workspaceId: string };
  },
): Promise<SnapResult> {
  if (!env.MIDTRANS_SERVER_KEY) return { ok: false, message: "Midtrans is not configured on this server." };

  const auth = btoa(`${env.MIDTRANS_SERVER_KEY}:`);
  let response: Response;
  try {
    response = await fetch(`${snapBase(env)}/transactions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: input.orderId, gross_amount: input.amount },
        item_details: [{ id: input.orderId, price: input.amount, quantity: 1, name: input.itemName.slice(0, 50) }],
        customer: input.customerEmail ? { email: input.customerEmail } : undefined,
        callbacks: { finish: input.finishUrl },
        custom_field1: input.custom?.plan,
        custom_field2: input.custom?.workspaceId,
        credit_card: { secure: true },
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, message: "Midtrans could not be reached." };
  }

  const payload = (await response.json().catch(() => null)) as { token?: string; redirect_url?: string } | null;
  if (!response.ok || !payload?.token || !payload.redirect_url) {
    console.error("midtrans_snap_error", response.status);
    return { ok: false, message: `Midtrans rejected the transaction (${response.status}).` };
  }
  return { ok: true, token: payload.token, redirectUrl: payload.redirect_url };
}

/** SHA-512 of order_id + status_code + gross_amount + server key, as required by Midtrans. */
export async function midtransSignature(orderId: string, statusCode: string, grossAmount: string, serverKey: string) {
  const data = new TextEncoder().encode(`${orderId}${statusCode}${grossAmount}${serverKey}`);
  const digest = await crypto.subtle.digest("SHA-512", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function signatureMatches(expected: string, received: string) {
  if (expected.length !== received.length) return false;
  let diff = 0;
  for (let index = 0; index < expected.length; index += 1) {
    diff |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  }
  return diff === 0;
}
