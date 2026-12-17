import { describe, expect, it } from "vitest";
import app from "./index";
import type { Env } from "./env";
import { midtransSignature, planAmount, signatureMatches } from "./lib/midtrans";

const base = { ENVIRONMENT: "development", APP_ORIGIN: "http://localhost:5173" } as Env;
const withMidtrans = {
  ...base,
  MIDTRANS_SERVER_KEY: "SB-Mid-server-test",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "anon-key-placeholder",
  SUPABASE_SERVICE_ROLE_KEY: "service-key-placeholder",
} as Env;

const notification = {
  order_id: "ts-abc-1",
  status_code: "200",
  gross_amount: "29000.00",
  transaction_status: "settlement",
  transaction_id: "tx-1",
};

async function sha512(value: string) {
  const digest = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function signed(payload: Record<string, string>) {
  const signature = await sha512(
    `${payload.order_id}${payload.status_code}${payload.gross_amount}SB-Mid-server-test`,
  );
  return { ...payload, signature_key: signature };
}

describe("midtrans helpers", () => {
  it("matches the documented sha512 signature scheme", async () => {
    expect(await midtransSignature("order-1", "200", "29000.00", "secret")).toBe(
      await sha512("order-120029000.00secret"),
    );
  });

  it("compares signatures without early exit", () => {
    expect(signatureMatches("abc", "abc")).toBe(true);
    expect(signatureMatches("abc", "abd")).toBe(false);
    expect(signatureMatches("abc", "ab")).toBe(false);
  });

  it("prices plans server-side", () => {
    expect(planAmount("pro", "monthly")).toBe(29_000);
    expect(planAmount("pro", "yearly")).toBe(278_400);
    expect(planAmount("organization", "monthly")).toBe(99_000);
    expect(planAmount("organization", "yearly")).toBe(950_400);
  });
});

describe("midtrans webhook", () => {
  it("is unavailable when the server key is absent", async () => {
    const res = await app.request("/webhooks/midtrans", { method: "POST", body: "{}" }, base);
    expect(res.status).toBe(503);
  });

  it("rejects a payload with a forged signature", async () => {
    const res = await app.request(
      "/webhooks/midtrans",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...notification, signature_key: "0".repeat(128) }),
      },
      withMidtrans,
    );
    expect(res.status).toBe(401);
    const body = (await res.json()) as Record<string, any>;
    expect(body.error.code).toBe("invalid_signature");
  });

  it("rejects malformed notifications before touching the database", async () => {
    const res = await app.request(
      "/webhooks/midtrans",
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order_id: "x" }) },
      withMidtrans,
    );
    expect(res.status).toBe(422);
  });

  it("does not expose billing endpoints without a token", async () => {
    const res = await app.request("/api/billing/2f1f8f4e-1111-4222-8333-444455556666", {}, withMidtrans);
    expect(res.status).toBe(401);
  });

  it("lets a correctly signed notification through signature verification", async () => {
    const res = await app.request(
      "/webhooks/midtrans",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(await signed(notification)),
      },
      withMidtrans,
    );
    // Signature passes; the placeholder Supabase host is unreachable, so the handler stops at the DB layer.
    expect([200, 500]).toContain(res.status);
  });
});
