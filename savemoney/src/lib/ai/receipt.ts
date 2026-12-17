import "server-only";
import { z } from "zod";
import { generateJson, getAiConfig } from "@/lib/ai/client";
import { receiptAiSchema, receiptFromAi, type ReceiptDraft } from "@/lib/ai/draft";
import { PROMPTS } from "@/lib/ai/prompts";
import { isQuotaExceeded, recordAiUsage } from "@/lib/ai/usage";
import { rateLimit } from "@/lib/rate-limit";

/** Batas data URL gambar (~1,5 MB base64). Klien sudah mengompres sebelum kirim. */
export const MAX_IMAGE_DATA_URL = 1_500_000;

export const receiptRequestSchema = z.object({
  imageDataUrl: z
    .string()
    .max(MAX_IMAGE_DATA_URL, "Foto terlalu besar. Coba foto ulang dengan kualitas lebih kecil.")
    .regex(
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/,
      "Format foto tidak didukung. Gunakan JPG, PNG, atau WEBP.",
    ),
});

export type ReceiptOutcome =
  | { ok: true; receipt: ReceiptDraft; notice: string | null }
  | {
      ok: false;
      code: "not_configured" | "invalid_image" | "rate_limited" | "failed";
      message: string;
    };

const RATE_LIMIT = { limit: 4, windowMs: 60_000 };

/**
 * Baca struk lewat model vision. Gambar hanya dikirim ke provider saat dipanggil,
 * tidak ditulis ke disk dan tidak disimpan di database.
 */
export async function interpretReceipt(userId: string, imageDataUrl: string): Promise<ReceiptOutcome> {
  const parsed = receiptRequestSchema.safeParse({ imageDataUrl });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_image",
      message: parsed.error.issues[0]?.message ?? "Foto struk tidak bisa dibaca.",
    };
  }

  const config = getAiConfig();
  if (!config.visionConfigured) {
    return {
      ok: false,
      code: "not_configured",
      message:
        "Pembacaan struk lewat AI belum aktif (AI_API_KEY / AI_MODEL_VISION belum diisi). Catat manual dulu, ya — nominal dan kategori tetap bisa diisi.",
    };
  }

  const limit = await rateLimit(`ai-receipt:${userId}`, RATE_LIMIT);
  if (!limit.ok) {
    return {
      ok: false,
      code: "rate_limited",
      message: "Terlalu banyak foto struk dalam satu menit. Tunggu sebentar lalu coba lagi.",
    };
  }

  if (await isQuotaExceeded(userId, "receipt")) {
    return {
      ok: false,
      code: "rate_limited",
      message: "Kuota baca struk hari ini sudah habis. Isi manual dulu, ya.",
    };
  }

  const result = await generateJson({
    system: PROMPTS.receipt.system,
    user: PROMPTS.receipt.user,
    schema: receiptAiSchema,
    model: "vision",
    imageDataUrl: parsed.data.imageDataUrl,
    maxTokens: 600,
    timeoutMs: 20_000,
    temperature: 0,
  });

  await recordAiUsage({
    userId,
    feature: "receipt",
    ok: result.ok,
    promptTokens: result.ok ? result.usage?.promptTokens : undefined,
    completionTokens: result.ok ? result.usage?.completionTokens : undefined,
  });

  if (!result.ok) {
    return {
      ok: false,
      code: "failed",
      message: `${result.message} Kamu bisa isi manual atau coba foto ulang yang lebih jelas.`,
    };
  }

  const validated = receiptAiSchema.safeParse(result.data);
  if (!validated.success) {
    return {
      ok: false,
      code: "failed",
      message:
        "Struk terbaca tapi formatnya tidak sesuai. Isi manual dulu, atau coba foto ulang yang lebih jelas.",
    };
  }

  const receipt = receiptFromAi(validated.data);
  return {
    ok: true,
    receipt,
    notice: receipt.needsConfirmation
      ? "Sebagian angka struk kurang jelas. Cek total, tanggal, dan nama toko sebelum simpan."
      : null,
  };
}
