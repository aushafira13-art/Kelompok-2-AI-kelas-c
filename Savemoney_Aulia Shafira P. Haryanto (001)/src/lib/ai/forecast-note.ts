import "server-only";
import { z } from "zod";
import { generateJson, getAiConfig } from "@/lib/ai/client";
import { PROMPTS } from "@/lib/ai/prompts";
import { isQuotaExceeded, recordAiUsage } from "@/lib/ai/usage";
import { addDays, formatDateID } from "@/lib/date";
import type { Forecast } from "@/lib/forecast/forecast";
import { forecastCopy, topOverBudget, type ForecastCopy } from "@/lib/forecast/messages";
import { rateLimit } from "@/lib/rate-limit";
import { formatRupiah } from "@/lib/utils";

export type ForecastNarrative = {
  summary: string;
  suggestion: string;
  /** "ai" bila model menjawab, "template" bila memakai kalimat berbasis aturan. */
  source: "ai" | "template";
};

const NOTE_SCHEMA = z.object({
  summary: z.string().trim().min(1).max(240),
  suggestion: z.string().trim().min(1).max(240),
});

/** Satu halaman dashboard hanya perlu satu panggilan per menit. */
const RATE_LIMIT = { limit: 6, windowMs: 60_000 };

export function templateNarrative(copy: ForecastCopy): ForecastNarrative {
  return { summary: copy.headline, suggestion: copy.suggestion, source: "template" };
}

/**
 * Lapisan teks AI: hanya menulis ulang angka yang sudah dihitung `lib/forecast`.
 * Gagal / belum dikonfigurasi / kena limit -> kalimat templat, tanpa error.
 */
export async function forecastNarrative(
  userId: string,
  forecast: Forecast,
  today: Date = new Date(),
): Promise<ForecastNarrative> {
  const copy = forecastCopy(forecast, today);
  const fallback = templateNarrative(copy);

  // Kondisi kosong lebih baik dijelaskan templat; tidak perlu memanggil model.
  if (forecast.state === "no_income" || forecast.state === "no_data") return fallback;
  if (!getAiConfig().configured) return fallback;
  if (!(await rateLimit(`ai-forecast:${userId}`, RATE_LIMIT)).ok) return fallback;
  if (await isQuotaExceeded(userId, "forecast")) return fallback;

  const runOutDate =
    forecast.runOutDay === null
      ? null
      : formatDateID(addDays(today, forecast.runOutDay - forecast.todayDay), {
          day: "numeric",
          month: "long",
        });

  const top = topOverBudget(forecast);
  const budgetNote = top
    ? `${top.name} sudah lewat ${formatRupiah(top.spent - top.amount)} dari anggaran ${formatRupiah(top.amount)}`
    : null;

  const result = await generateJson({
    system: PROMPTS.forecast.system,
    user: PROMPTS.forecast.user({
      remaining: formatRupiah(forecast.remaining),
      daysLeft: forecast.remainingDays,
      burnPerDay: formatRupiah(forecast.burnPerDay),
      safePerDay: formatRupiah(forecast.safePerDay),
      runOutDate,
      level: forecast.level === "red" ? "kritis" : forecast.level === "yellow" ? "waspada" : "aman",
      budgetNote,
    }),
    schema: NOTE_SCHEMA,
    model: "text",
    maxTokens: 200,
    timeoutMs: 8_000,
    temperature: 0.4,
  });

  await recordAiUsage({
    userId,
    feature: "forecast",
    ok: result.ok,
    promptTokens: result.ok ? result.usage?.promptTokens : undefined,
    completionTokens: result.ok ? result.usage?.completionTokens : undefined,
  });

  if (!result.ok) return fallback;
  return { summary: result.data.summary, suggestion: result.data.suggestion, source: "ai" };
}
