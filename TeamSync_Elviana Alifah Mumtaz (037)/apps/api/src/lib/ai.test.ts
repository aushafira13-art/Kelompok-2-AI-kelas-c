import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { aiConfig, generateJson } from "./ai";
import type { Env } from "../env";

const env: Env = {
  ENVIRONMENT: "development",
  APP_ORIGIN: "http://127.0.0.1:5173",
  AI_PROVIDER: "openai",
  AI_API_KEY: "test-key",
  AI_MODEL: "gpt-test",
};

const schema = z.object({ tasks: z.array(z.object({ title: z.string() })) });

function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("aiConfig", () => {
  it("returns null without an api key", () => {
    expect(aiConfig({ ...env, AI_API_KEY: undefined })).toBeNull();
  });

  it("resolves provider defaults and honours overrides", () => {
    expect(aiConfig(env)).toMatchObject({ baseUrl: "https://api.openai.com/v1", model: "gpt-test" });
    expect(aiConfig({ ...env, AI_PROVIDER: "groq", AI_MODEL: undefined })).toMatchObject({
      baseUrl: "https://api.groq.com/openai/v1",
      model: "llama-3.3-70b-versatile",
    });
    expect(aiConfig({ ...env, AI_PROVIDER: "custom", AI_BASE_URL: "https://ai.example.com/v1/" })).toMatchObject({
      baseUrl: "https://ai.example.com/v1",
    });
  });
});

describe("generateJson", () => {
  it("parses and validates a well-formed response", async () => {
    const fetchMock = mockFetch({ choices: [{ message: { content: '{"tasks":[{"title":"Draft survey"}]}' } }] });
    const result = await generateJson(env, { system: "s", prompt: "p", schema });
    expect(result).toEqual({ ok: true, data: { tasks: [{ title: "Draft survey" }] } });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({ authorization: "Bearer test-key" });
    expect(JSON.parse(String(init.body))).toMatchObject({ model: "gpt-test", response_format: { type: "json_object" } });
  });

  it("rejects malformed JSON and schema mismatches", async () => {
    mockFetch({ choices: [{ message: { content: "not json" } }] });
    expect(await generateJson(env, { system: "s", prompt: "p", schema })).toMatchObject({ ok: false });

    mockFetch({ choices: [{ message: { content: '{"tasks":[{"name":"wrong"}]}' } }] });
    expect(await generateJson(env, { system: "s", prompt: "p", schema })).toMatchObject({ ok: false });
  });

  it("reports provider failures without throwing", async () => {
    mockFetch({ error: "nope" }, 401);
    const unauthorized = await generateJson(env, { system: "s", prompt: "p", schema });
    expect(unauthorized.ok).toBe(false);
    if (!unauthorized.ok) expect(unauthorized.message).toContain("401");

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const offline = await generateJson(env, { system: "s", prompt: "p", schema });
    expect(offline.ok).toBe(false);
  });

  it("fails fast when the key is missing", async () => {
    const fetchMock = mockFetch({});
    const result = await generateJson({ ...env, AI_API_KEY: undefined }, { system: "s", prompt: "p", schema });
    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
