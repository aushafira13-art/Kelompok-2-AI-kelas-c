/**
 * Deteksi pengeluaran rutin bulanan dari riwayat (kos, pulsa, langganan).
 * Aturan: satu transaksi per bulan, minimal dua bulan berbeda, nominal mirip
 * (±25%), dan tanggal berdekatan (±3 hari). Tidak butuh tabel baru.
 */

import { wibParts } from "@/lib/date";
import type { ScheduledExpense } from "@/lib/forecast/forecast";

export type HistoryRow = {
  date: Date;
  amount: number;
  categoryId: string | null;
};

export const SCHEDULED_AMOUNT_TOLERANCE = 0.25;
export const SCHEDULED_DAY_TOLERANCE = 3;
export const SCHEDULED_MIN_MONTHS = 2;

function monthKeyWIB(date: Date): string {
  const { year, month } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function detectScheduledExpenses(
  rows: HistoryRow[],
  options: { categoryNames: Map<string, string>; today: Date },
): ScheduledExpense[] {
  const currentMonth = monthKeyWIB(options.today);
  const byCategory = new Map<string, Map<string, HistoryRow[]>>();

  for (const row of rows) {
    if (!row.categoryId) continue;
    const month = monthKeyWIB(row.date);
    const months = byCategory.get(row.categoryId) ?? new Map<string, HistoryRow[]>();
    const items = months.get(month) ?? [];
    items.push(row);
    months.set(month, items);
    byCategory.set(row.categoryId, months);
  }

  const detected: ScheduledExpense[] = [];

  for (const [categoryId, months] of byCategory) {
    const monthly = [...months.entries()].filter(([, items]) => items.length === 1);
    if (monthly.length < SCHEDULED_MIN_MONTHS) continue;

    const amounts = monthly.map(([, items]) => items[0].amount);
    const days = monthly.map(([, items]) => wibParts(items[0].date).day);
    const amountMedian = median(amounts);
    if (amountMedian <= 0) continue;

    const amountsSimilar = amounts.every(
      (amount) => Math.abs(amount - amountMedian) / amountMedian <= SCHEDULED_AMOUNT_TOLERANCE,
    );
    const dayMedian = median(days);
    const daysClose = days.every((day) => Math.abs(day - dayMedian) <= SCHEDULED_DAY_TOLERANCE);
    if (!amountsSimilar || !daysClose) continue;

    detected.push({
      categoryId,
      label: options.categoryNames.get(categoryId) ?? "Tagihan rutin",
      amount: Math.round(amountMedian / 500) * 500,
      dayOfMonth: Math.round(dayMedian),
      ...(months.has(currentMonth) ? { paidThisMonth: true } : {}),
    });
  }

  return detected.sort((a, b) => a.dayOfMonth - b.dayOfMonth);
}
