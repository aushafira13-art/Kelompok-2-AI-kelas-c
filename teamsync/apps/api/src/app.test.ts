import { describe, expect, it } from "vitest";
import app from "./index";
import type { Env } from "./env";

const unconfigured = { ENVIRONMENT: "development", APP_ORIGIN: "http://localhost:5173" } as Env;
const configured = {
  ...unconfigured,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "anon-key-placeholder",
  SUPABASE_SERVICE_ROLE_KEY: "service-key-placeholder",
} as Env;

describe("api", () => {
  it("reports which credentials are missing without leaking values", async () => {
    const res = await app.request("/health", {}, unconfigured);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, any>;
    expect(body.ok).toBe(false);
    expect(body.missing).toEqual(["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]);
  });

  it("returns 503 for api calls when Supabase is not configured", async () => {
    const res = await app.request("/api/workspaces", {}, unconfigured);
    expect(res.status).toBe(503);
    const body = (await res.json()) as Record<string, any>;
    expect(body.error.code).toBe("not_configured");
  });

  it("rejects api calls without a bearer token", async () => {
    const res = await app.request("/api/workspaces", {}, configured);
    expect(res.status).toBe(401);
    const body = (await res.json()) as Record<string, any>;
    expect(body.error.code).toBe("missing_token");
  });

  it("answers unknown routes with a JSON 404", async () => {
    const res = await app.request("/nope", {}, configured);
    expect(res.status).toBe(404);
    const body = (await res.json()) as Record<string, any>;
    expect(body.error.code).toBe("not_found");
  });
});