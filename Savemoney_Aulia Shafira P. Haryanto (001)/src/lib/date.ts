/**
 * Helper waktu dengan zona Asia/Jakarta (WIB, UTC+7).
 * Semua Date disimpan sebagai UTC di database; tampilan & batas hari/bulan
 * dihitung dalam WIB agar "hari ini" sesuai jam pengguna di Indonesia.
 */

export const WIB_OFFSET_MINUTES = 7 * 60;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function wibParts(date: Date) {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MINUTES * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export function startOfWIBDay(date: Date): Date {
  const { year, month, day } = wibParts(date);
  return new Date(Date.UTC(year, month - 1, day) - WIB_OFFSET_MINUTES * 60_000);
}

export function endOfWIBDay(date: Date): Date {
  return new Date(startOfWIBDay(date).getTime() + MS_PER_DAY - 1);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function monthKey(date: Date): string {
  const { year, month } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function wibMonthRange(date: Date) {
  const { year, month } = wibParts(date);
  const start = new Date(Date.UTC(year, month - 1, 1) - WIB_OFFSET_MINUTES * 60_000);
  const end = new Date(Date.UTC(year, month, 1) - WIB_OFFSET_MINUTES * 60_000 - 1);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start, end, daysInMonth, year, month };
}

/** Sisa hari termasuk hari ini sampai akhir bulan (WIB). */
export function remainingDaysInMonth(date: Date = new Date()): number {
  const { day } = wibParts(date);
  const { daysInMonth } = wibMonthRange(date);
  return Math.max(1, daysInMonth - day + 1);
}

export function formatDateID(
  date: Date,
  opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...opts }).format(date);
}

export function formatTimeID(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDayNameID(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long" }).format(date);
}

export function greetingID(date: Date = new Date()): string {
  const { hour } = wibParts(date);
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

/** Tanggal "YYYY-MM-DD" untuk input type="date", berdasarkan WIB. */
export function toDateInputValue(date: Date = new Date()): string {
  const { year, month, day } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Ubah "YYYY-MM-DD" (WIB) menjadi Date UTC yang tepat tengah malam WIB. */
export function fromDateInputValue(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(Date.UTC(year, month - 1, day) - WIB_OFFSET_MINUTES * 60_000);
}

const DATE_INPUT_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validasi tanggal kalender sungguhan (menolak 2026-02-30). */
export function isValidDateInput(value: string): boolean {
  if (!DATE_INPUT_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

