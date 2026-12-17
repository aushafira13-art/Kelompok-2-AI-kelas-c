import "server-only";
import { generateJson, getAiConfig } from "@/lib/ai/client";
import {
  aiDraftSchema,
  buildRuleDraft,
  draftFromAi,
  guessMerchant,
  interpretRequestSchema,
  normalizeMerchantKey,
  type InterpretDraft,
} from "@/lib/ai/draft";
import { findMerchantRule } from "@/lib/ai/merchant-rules";
import { PROMPTS } from "@/lib/ai/prompts";
import { isQuotaExceeded, recordAiUsage } from "@/lib/ai/usage";
import { getCategories } from "@/lib/queries/transactions";
import { rateLimit } from "@/lib/rate-limit";

export type InterpretOutcome =
  | {
      ok: true;
      draft: InterpretDraft;
      aiConfigured: boolean;
      aiUsed: boolean;
      notice: string | null;
    }
  | { ok: false; code: "invalid_input" | "rate_limited"; message: string };

const RATE_LIMIT = { limit: 12, windowMs: 60_000 };

/**
 * Ubah satu kalimat ("tadi beli kopi dua puluh ribu") menjadi draft transaksi.
 * Urutan: aturan merchant milik pengguna -> AI (bila aktif) -> aturan kata kunci.
 * Nominal selalu diparsing di kode, tidak pernah diambil dari model.
 */
export async function interpretText(userId: string, rawText: string): Promise<InterpretOutcome> {
  const parsedInput = interpretRequestSchema.safeParse({ text: rawText });
  if (!parsedInput.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsedInput.error.issues[0]?.message ?? "Kalimat belum bisa dibaca.",
    };
  }

  const text = parsedInput.data.text;
  const categories = await getCategories(userId);

  // Rate limit berlaku untuk semua permintaan, termasuk saat AI belum aktif.
  const limit = await rateLimit(`ai-interpret:${userId}`, RATE_LIMIT);
  if (!limit.ok) {
    return {
      ok: true,
      draft: buildRuleDraft(text, categories),
      aiConfigured: getAiConfig().configured,
      aiUsed: false,
      notice: "Terlalu sering memakai AI. Kategori ditebak dari kata kunci dulu, ya.",
    };
  }

  const merchantKey = normalizeMerchantKey(guessMerchant(text));

  // 1. Aturan merchant yang pernah dikoreksi pengguna menang atas AI.
  const rule = await findMerchantRule(userId, merchantKey);
  if (rule) {
    const base = buildRuleDraft(text, categories);
    const category = categories.find((item) => item.id === rule.categoryId);
    return {
      ok: true,
      draft: {
        ...base,
        categoryId: rule.categoryId,
        categorySlug: category?.slug ?? base.categorySlug,
        confidence: 0.95,
        needsConfirmation: false,
        origin: "merchant-rule",
      },
      aiConfigured: getAiConfig().configured,
      aiUsed: false,
      notice: `Kategori “${category?.name ?? "pilihanmu"}” dipakai karena merchant ini pernah kamu koreksi.`,
    };
  }

  const config = getAiConfig();
  const fallback = (notice: string, aiUsed: boolean): InterpretOutcome => ({
    ok: true,
    draft: buildRuleDraft(text, categories),
    aiConfigured: config.configured,
    aiUsed,
    notice,
  });

  if (!config.configured) {
    return fallback(
      "AI belum terhubung, jadi kategori ditebak dari kata kunci. Cek dan ubah bila perlu.",
      false,
    );
  }

  if (await isQuotaExceeded(userId, "interpret")) {
    return fallback("Kuota AI harianmu sudah habis. Kategori ditebak dari kata kunci dulu, ya.", false);
  }

  const result = await generateJson({
    system: PROMPTS.interpret.system,
    user: PROMPTS.interpret.user(
      text,
      categories.map((category) => ({ slug: category.slug, name: category.name })),
    ),
    schema: aiDraftSchema,
    model: "text",
    maxTokens: 220,
    timeoutMs: 8_000,
    temperature: 0,
  });

  await recordAiUsage({
    userId,
    feature: "interpret",
    ok: result.ok,
    promptTokens: result.ok ? result.usage?.promptTokens : undefined,
    completionTokens: result.ok ? result.usage?.completionTokens : undefined,
  });

  if (!result.ok) {
    return fallback(`${result.message} Kategori ditebak dari kata kunci dulu, ya.`, true);
  }

  const validated = aiDraftSchema.safeParse(result.data);
  if (!validated.success) {
    return fallback("Jawaban AI tidak sesuai format. Kategori ditebak dari kata kunci dulu, ya.", true);
  }

  const draft = draftFromAi(validated.data, text, categories);
  return {
    ok: true,
    draft,
    aiConfigured: true,
    aiUsed: true,
    notice: draft.needsConfirmation
      ? "AI belum yakin dengan kategorinya. Pilih kategori yang paling pas sebelum simpan."
      : null,
  };
}
