import "server-only";
import { generateJson, getAiConfig } from "@/lib/ai/client";
import { PROMPTS } from "@/lib/ai/prompts";
import { aiHealthSchema, type AiHealthStatus } from "@/lib/ai/types";

/**
 * Cek kesiapan layanan AI. Tidak pernah melempar error dan tidak pernah
 * mengembalikan API key ke pemanggil.
 */
export async function checkAiHealth(): Promise<AiHealthStatus> {
  const config = getAiConfig();
  const checkedAt = new Date().toISOString();

  if (!config.configured) {
    return {
      status: "unconfigured",
      message:
        "AI belum aktif karena AI_API_KEY / AI_MODEL_TEXT belum diisi. Semua fitur inti tetap berjalan dengan aturan lokal.",
      model: null,
      latencyMs: null,
      checkedAt,
    };
  }

  const result = await generateJson({
    system: PROMPTS.healthCheck.system,
    user: PROMPTS.healthCheck.user,
    schema: aiHealthSchema,
    model: "text",
    maxTokens: 60,
    timeoutMs: 8_000,
    temperature: 0,
  });

  if (!result.ok) {
    return {
      status: "unreachable",
      message: result.message,
      model: config.textModel,
      latencyMs: result.latencyMs,
      checkedAt,
    };
  }

  return {
    status: "ready",
    message: result.data.message || "Koneksi AI siap.",
    model: result.model,
    latencyMs: result.latencyMs,
    checkedAt,
  };
}
