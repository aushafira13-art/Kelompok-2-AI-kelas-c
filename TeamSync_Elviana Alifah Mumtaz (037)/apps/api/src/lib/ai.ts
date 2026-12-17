import type { z } from "zod";
import type { Env } from "../env";

const providerBases: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  deepseek: "https://api.deepseek.com/v1",
  mistral: "https://api.mistral.ai/v1",
};

const providerModels: Record<string, string> = {
  openai: "gpt-4o-mini",
  groq: "llama-3.3-70b-versatile",
  openrouter: "openai/gpt-4o-mini",
  deepseek: "deepseek-chat",
  mistral: "mistral-large-latest",
};

export function aiConfig(env: Env) {
  if (!env.AI_API_KEY) return null;
  const provider = (env.AI_PROVIDER ?? "openai").toLowerCase();
  const baseUrl = (env.AI_BASE_URL ?? providerBases[provider] ?? "").replace(/\/+$/, "");
  if (!baseUrl) return null;
  return {
    provider,
    baseUrl,
    apiKey: env.AI_API_KEY,
    model: env.AI_MODEL || providerModels[provider] || "gpt-4o-mini",
  };
}

export type AiFailure = { ok: false; message: string };
export type AiSuccess<T> = { ok: true; data: T };
export type AiResult<T> = AiSuccess<T> | AiFailure;

/**
 * Calls an OpenAI-compatible chat completion and validates the JSON body
 * against the given schema. Nothing is stored: callers decide what to keep.
 */
export async function generateJson<T>(
  env: Env,
  options: {
    system: string;
    prompt: string;
    schema: z.ZodType<T>;
    maxTokens?: number;
    temperature?: number;
  },
): Promise<AiResult<T>> {
  const config = aiConfig(env);
  if (!config) return { ok: false, message: "AI is not configured on this server." };

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: options.temperature ?? 0.4,
        max_tokens: options.maxTokens ?? 1600,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: options.system },
          { role: "user", content: options.prompt },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return { ok: false, message: "The AI provider could not be reached." };
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("ai_provider_error", response.status, detail.slice(0, 300));
    return { ok: false, message: `The AI provider rejected the request (${response.status}).` };
  }

  const payload = (await response.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[] }
    | null;
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) return { ok: false, message: "The AI provider returned an empty response." };

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return { ok: false, message: "The AI provider returned malformed JSON." };
  }

  const parsed = options.schema.safeParse(raw);
  if (!parsed.success) {
    console.error("ai_schema_mismatch", JSON.stringify(parsed.error.issues).slice(0, 500));
    return { ok: false, message: "The AI response did not match the expected shape." };
  }
  return { ok: true, data: parsed.data };
}
