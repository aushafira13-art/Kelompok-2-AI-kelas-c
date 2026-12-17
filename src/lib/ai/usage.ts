import "server-only";
import { prisma } from "@/lib/db";
import { wibParts } from "@/lib/date";

export type AiFeature = "interpret" | "receipt" | "forecast";

/** Kuota harian per pengguna. Fallback lokal tetap jalan setelah kuota habis. */
export const AI_DAILY_QUOTA: Record<AiFeature, number> = {
  interpret: 80,
  receipt: 15,
  forecast: 40,
};

/** Kunci hari WIB, misalnya "2026-11-30". */
export function todayWIBKey(date: Date = new Date()): string {
  const { year, month, day } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export async function recordAiUsage(input: {
  userId: string;
  feature: AiFeature;
  ok: boolean;
  promptTokens?: number;
  completionTokens?: number;
}): Promise<void> {
  const day = todayWIBKey();
  const promptTokens = Math.max(0, Math.round(input.promptTokens ?? 0));
  const completionTokens = Math.max(0, Math.round(input.completionTokens ?? 0));

  try {
    await prisma.usageCounter.upsert({
      where: { userId_feature_day: { userId: input.userId, feature: input.feature, day } },
      create: {
        userId: input.userId,
        feature: input.feature,
        day,
        calls: 1,
        failures: input.ok ? 0 : 1,
        tokensIn: promptTokens,
        tokensOut: completionTokens,
      },
      update: {
        calls: { increment: 1 },
        failures: input.ok ? undefined : { increment: 1 },
        tokensIn: { increment: promptTokens },
        tokensOut: { increment: completionTokens },
      },
    });
  } catch {
    // Penghitung tidak boleh menggagalkan pencatatan transaksi.
    console.error("[ai] gagal mencatat pemakaian");
  }
}

export type UsageRow = {
  feature: AiFeature;
  calls: number;
  failures: number;
  tokensIn: number;
  tokensOut: number;
  quota: number;
};

export async function getUsageToday(userId: string): Promise<UsageRow[]> {
  const day = todayWIBKey();
  let rows: { feature: string; calls: number; failures: number; tokensIn: number; tokensOut: number }[] = [];
  try {
    rows = await prisma.usageCounter.findMany({
      where: { userId, day },
      select: { feature: true, calls: true, failures: true, tokensIn: true, tokensOut: true },
    });
  } catch {
    // Klien Prisma lama (server belum restart setelah migrasi) tidak boleh mematikan halaman.
    console.error("[ai] gagal membaca pemakaian");
  }

  return (Object.keys(AI_DAILY_QUOTA) as AiFeature[]).map((feature) => {
    const row = rows.find((item) => item.feature === feature);
    return {
      feature,
      calls: row?.calls ?? 0,
      failures: row?.failures ?? 0,
      tokensIn: row?.tokensIn ?? 0,
      tokensOut: row?.tokensOut ?? 0,
      quota: AI_DAILY_QUOTA[feature],
    };
  });
}

export type UsageSummaryRow = {
  feature: AiFeature;
  calls: number;
  failures: number;
  tokensIn: number;
  tokensOut: number;
  quota: number;
};

/**
 * Total pemakaian AI hari ini (WIB) seluruh pengguna, untuk halaman admin.
 * Kuota tetap per pengguna, jadi `quota` di sini hanya pengingat batas harian
 * satu pengguna.
 */
export async function getUsageTodayAll(): Promise<UsageSummaryRow[]> {
  const day = todayWIBKey();
  type Totals = { calls: number; failures: number; tokensIn: number; tokensOut: number };
  const totals = new Map<string, Totals>();
  try {
    const rows = await prisma.usageCounter.findMany({
      where: { day },
      select: { feature: true, calls: true, failures: true, tokensIn: true, tokensOut: true },
    });
    for (const row of rows) {
      const current = totals.get(row.feature) ?? { calls: 0, failures: 0, tokensIn: 0, tokensOut: 0 };
      current.calls += row.calls;
      current.failures += row.failures;
      current.tokensIn += row.tokensIn;
      current.tokensOut += row.tokensOut;
      totals.set(row.feature, current);
    }
  } catch {
    console.error("[ai] gagal membaca ringkasan pemakaian");
  }

  return (Object.keys(AI_DAILY_QUOTA) as AiFeature[]).map((feature) => {
    const row = totals.get(feature);
    return {
      feature,
      calls: row?.calls ?? 0,
      failures: row?.failures ?? 0,
      tokensIn: row?.tokensIn ?? 0,
      tokensOut: row?.tokensOut ?? 0,
      quota: AI_DAILY_QUOTA[feature],
    };
  });
}

export async function isQuotaExceeded(userId: string, feature: AiFeature): Promise<boolean> {
  const day = todayWIBKey();
  try {
    const row = await prisma.usageCounter.findUnique({
      where: { userId_feature_day: { userId, feature, day } },
      select: { calls: true },
    });
    return (row?.calls ?? 0) >= AI_DAILY_QUOTA[feature];
  } catch {
    // Gagal membaca penghitung bukan alasan memblokir pengguna; kuota tetap dijaga rate limit.
    return false;
  }
}
