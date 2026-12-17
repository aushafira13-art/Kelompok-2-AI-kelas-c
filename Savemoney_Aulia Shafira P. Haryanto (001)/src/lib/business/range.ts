import { addDays, endOfWIBDay, startOfWIBDay, wibParts } from "@/lib/date";
import type { SaleLike } from "./types";

export type ReportPeriod = "day" | "week" | "month" | "custom";

export type DateRange = {
  start: Date;
  end: Date;
  period: ReportPeriod;
  label: string;
};

/** Kunci hari WIB: YYYY-MM-DD. Dipakai untuk nota dan tutup kasir. */
export function wibDayKey(date: Date = new Date()): string {
  const { year, month, day } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function wibMonthKey(date: Date): string {
  const { year, month } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Senin sebagai awal minggu (WIB). */
export function startOfWIBWeek(date: Date): Date {
  const dayStart = startOfWIBDay(date);
  const shifted = new Date(dayStart.getTime() + 7 * 60 * 60_000);
  const weekday = shifted.getUTCDay(); // 0 = Minggu
  const diff = weekday === 0 ? 6 : weekday - 1;
  return addDays(dayStart, -diff);
}

export function periodRange(
  period: ReportPeriod,
  now: Date = new Date(),
  custom?: { from?: Date; to?: Date },
): DateRange {
  if (period === "day") {
    return { start: startOfWIBDay(now), end: endOfWIBDay(now), period, label: "Hari ini" };
  }
  if (period === "week") {
    const start = startOfWIBWeek(now);
    return { start, end: endOfWIBDay(addDays(start, 6)), period, label: "Minggu ini" };
  }
  if (period === "month") {
    const { year, month } = wibParts(now);
    const start = new Date(Date.UTC(year, month - 1, 1) - 7 * 60 * 60_000);
    const end = new Date(Date.UTC(year, month, 1) - 7 * 60 * 60_000 - 1);
    return { start, end, period, label: "Bulan ini" };
  }
  const from = custom?.from ?? now;
  const to = custom?.to ?? now;
  const start = startOfWIBDay(from);
  const end = endOfWIBDay(to);
  return {
    start: start <= end ? start : startOfWIBDay(to),
    end: start <= end ? end : endOfWIBDay(from),
    period,
    label: "Rentang pilihan",
  };
}

export function isWithin(date: Date, range: { start: Date; end: Date }): boolean {
  const time = date.getTime();
  return time >= range.start.getTime() && time <= range.end.getTime();
}

/** Daftar hari (WIB) dalam rentang, untuk grafik harian. */
export function eachDay(range: { start: Date; end: Date }): Date[] {
  const days: Date[] = [];
  let cursor = startOfWIBDay(range.start);
  const last = startOfWIBDay(range.end);
  while (cursor.getTime() <= last.getTime() && days.length < 400) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

/** Omzet per hari untuk grafik. Penjualan batal tidak dihitung. */
export function dailyRevenue(sales: SaleLike[], range: { start: Date; end: Date }): {
  day: string;
  label: string;
  omzet: number;
  laba: number;
  transaksi: number;
}[] {
  const buckets = new Map<string, { omzet: number; laba: number; transaksi: number }>();
  for (const day of eachDay(range)) {
    buckets.set(wibDayKey(day), { omzet: 0, laba: 0, transaksi: 0 });
  }
  for (const sale of sales) {
    if (sale.status === "cancelled") continue;
    if (!isWithin(sale.date, range)) continue;
    const key = wibDayKey(sale.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.omzet += sale.total;
    bucket.laba += sale.total - sale.costTotal;
    bucket.transaksi += 1;
  }
  return [...buckets.entries()].map(([day, value]) => {
    const [, month, date] = day.split("-");
    return { day, label: `${Number(date)}/${Number(month)}`, ...value };
  });
}
