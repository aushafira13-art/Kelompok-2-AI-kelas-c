import "server-only";
import OpenAI from "openai";
import type { ZodType } from "zod";

export const DEFAULT_AI_BASE_URL = "https://ai.sumopod.com/v1";

export type AiConfig = {
  apiKey: string;
  baseURL: string;
  textModel: string;
  visionModel: string;
  /** True bila key + model teks tersedia. */
  configured: boolean;
  /** True bila key + model vision tersedia (OCR struk). */
  visionConfigured: boolean;
};

/**
 * Semua konfigurasi AI dibaca dari environment, tidak pernah di-hardcode.
 * Dipanggil di server saja (modul ini "server-only").
 */
export function getAiConfig(): AiConfig {
  const apiKey = (process.env.AI_API_KEY ?? "").trim();
  const baseURL = (process.env.AI_BASE_URL ?? "").trim() || DEFAULT_AI_BASE_URL;
  const textModel = (process.env.AI_MODEL_TEXT ?? "").trim();
  const visionModel = (process.env.AI_MODEL_VISION ?? "").trim();

  return {
    apiKey,
    baseURL,
    textModel,
    visionModel,
    configured: Boolean(apiKey && textModel),
    visionConfigured: Boolean(apiKey && visionModel),
  };
}

let cachedClient: { signature: string; client: OpenAI } | null = null;

/** Client terpusat. Null bila belum dikonfigurasi (mode demo). */
export function getAiClient(): OpenAI | null {
  const config = getAiConfig();
  if (!config.apiKey) return null;

  const signature = `${config.baseURL}::${config.apiKey.slice(0, 6)}`;
  if (cachedClient?.signature === signature) return cachedClient.client;

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    maxRetries: 1,
  });

  cachedClient = { signature, client };
  return client;
}

export type AiFailureReason =
  | "not_configured"
  | "timeout"
  | "rate_limited"
  | "invalid_response"
  | "upstream_error";

export type AiSuccess<T> = {
  ok: true;
  data: T;
  model: string;
  latencyMs: number;
  /** Pemakaian token dari provider, bila dilaporkan. */
  usage?: { promptTokens: number; completionTokens: number };
};
export type AiFailure = {
  ok: false;
  reason: AiFailureReason;
  message: string;
  latencyMs: number;
};
export type AiResult<T> = AiSuccess<T> | AiFailure;

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_MAX_TOKENS = 400;

export const AI_FRIENDLY_ERRORS: Record<AiFailureReason, string> = {
  not_configured:
    "Fitur AI belum aktif. Kamu tetap bisa mencatat dan mengelola keuangan secara manual.",
  timeout: "Layanan AI sedang lambat merespons. Coba lagi sebentar lagi.",
  rate_limited: "Terlalu banyak permintaan ke AI. Tunggu sekitar satu menit, ya.",
  invalid_response: "Jawaban AI tidak sesuai format. Coba lagi atau isi manual.",
  upstream_error: "Layanan AI sedang tidak tersedia. Coba lagi nanti.",
};

function stripCodeFences(content: string): string {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

type GenerateJsonOptions<T> = {
  system: string;
  user: string;
  schema: ZodType<T>;
  /** "text" memakai AI_MODEL_TEXT, "vision" memakai AI_MODEL_VISION. */
  model?: "text" | "vision";
  /** Data URL gambar (base64) untuk model vision. */
  imageDataUrl?: string;
  maxTokens?: number;
  timeoutMs?: number;
  temperature?: number;
};

/**
 * Panggil model dengan output JSON terstruktur, lalu validasi dengan Zod.
 * Tidak pernah melempar error ke pemanggil: kegagalan dikembalikan sebagai
 * AiFailure agar UI bisa jatuh ke fallback berbasis aturan.
 */
export async function generateJson<T>(options: GenerateJsonOptions<T>): Promise<AiResult<T>> {
  const startedAt = Date.now();
  const config = getAiConfig();
  const kind = options.model ?? "text";
  const model = kind === "vision" ? config.visionModel : config.textModel;
  const client = getAiClient();

  if (!client || !model) {
    return {
      ok: false,
      reason: "not_configured",
      message: AI_FRIENDLY_ERRORS.not_configured,
      latencyMs: Date.now() - startedAt,
    };
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const userContent =
      kind === "vision" && options.imageDataUrl
        ? [
            { type: "text" as const, text: options.user },
            { type: "image_url" as const, image_url: { url: options.imageDataUrl } },
          ]
        : options.user;

    const completion = await client.chat.completions.create(
      {
        model,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? DEFAULT_MAX_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: options.system },
          { role: "user", content: userContent },
        ],
      },
      { timeout: timeoutMs, signal: controller.signal },
    );

    const latencyMs = Date.now() - startedAt;
    const content = completion.choices?.[0]?.message?.content ?? "";
    if (!content) {
      return {
        ok: false,
        reason: "invalid_response",
        message: AI_FRIENDLY_ERRORS.invalid_response,
        latencyMs,
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripCodeFences(content));
    } catch {
      return {
        ok: false,
        reason: "invalid_response",
        message: AI_FRIENDLY_ERRORS.invalid_response,
        latencyMs,
      };
    }

    const validated = options.schema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        reason: "invalid_response",
        message: AI_FRIENDLY_ERRORS.invalid_response,
        latencyMs,
      };
    }

    return {
      ok: true,
      data: validated.data,
      model,
      latencyMs,
      usage: completion.usage
        ? {
            promptTokens: completion.usage.prompt_tokens ?? 0,
            completionTokens: completion.usage.completion_tokens ?? 0,
          }
        : undefined,
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const name = error instanceof Error ? error.name : "";
    const status = (error as { status?: number }).status;

    if (name === "AbortError" || controller.signal.aborted) {
      return {
        ok: false,
        reason: "timeout",
        message: AI_FRIENDLY_ERRORS.timeout,
        latencyMs,
      };
    }
    if (status === 429) {
      return {
        ok: false,
        reason: "rate_limited",
        message: AI_FRIENDLY_ERRORS.rate_limited,
        latencyMs,
      };
    }
    // Jangan pernah log key atau isi prompt ke output.
    console.error("[ai] upstream error:", status ?? name ?? "unknown");
    return {
      ok: false,
      reason: "upstream_error",
      message: AI_FRIENDLY_ERRORS.upstream_error,
      latencyMs,
    };
  } finally {
    clearTimeout(timer);
  }
}
