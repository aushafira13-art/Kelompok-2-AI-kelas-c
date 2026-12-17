/**
 * Prediksi uang saku — murni perhitungan lokal, tanpa AI.
 *
 * Prinsip:
 * - Rata-rata harian diberi bobot lebih besar pada hari terbaru (decay 0.85/hari).
 * - Ditambah tren linear (kemiringan 28 hari terakhir), dibatasi ±30% rata-rata
 *   agar satu hari boros tidak membuat proyeksi liar.
 * - Pengeluaran rutin bulanan (kos, pulsa, langganan) yang terdeteksi dari
 *   riwayat dihitung terpisah pada tanggalnya, bukan dirata-ratakan.
 * - Semua angka rupiah bulat; tanggal memakai zona WIB.
 */

import { startOfWIBDay, wibParts } from "@/lib/date";

export const FORECAST_WINDOW_DAYS = 28;
/** Bobot hari ini = 1, kemarin = 0.85, dua hari lalu = 0.85^2, dst. */
export const RECENCY_DECAY = 0.85;
/**
 * Ambang peringatan dini: proyeksi habis lebih dari 5 hari sebelum akhir bulan
 * dianggap kritis (merah); habis dalam 5 hari terakhir bulan dianggap waspada
 * (kuning). Angka ini juga dipakai untuk menyusun saran.
 */
export const EARLY_WARNING_DAYS = 5;
export const MIN_DAYS_FOR_PREDICTION = 3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type DailySpend = { date: Date; amount: number };

export type ScheduledExpense = {
  label: string;
  amount: number;
  /** Tanggal dalam bulan (1–31). */
  dayOfMonth: number;
  categoryId: string | null;
  /** True bila bulan ini sudah ada transaksi untuk kategori ini. */
  paidThisMonth?: boolean;
};

export type BudgetProgress = {
  categoryId: string;
  name: string;
  icon: string;
  amount: number;
  spent: number;
};

export type ForecastInput = {
  /** Waktu sekarang (WIB dipakai untuk menentukan "hari ini"). */
  today: Date;
  monthlyIncome: number;
  /** Pemasukan tambahan bulan ini di luar uang saku (freelance, hadiah, dsb). */
  extraIncome: number;
  /** Total pengeluaran pribadi bulan ini sampai hari ini. */
  monthSpent: number;
  daysInMonth: number;
  /** Pengeluaran harian jendela terakhir, TANPA kategori rutin terjadwal. */
  dailySpend: DailySpend[];
  /** Pengeluaran harian bulan ini (termasuk rutin) untuk grafik saldo. */
  monthDailySpend: DailySpend[];
  scheduled: ScheduledExpense[];
  budgets: BudgetProgress[];
};

export type ForecastState = "ok" | "no_income" | "no_data" | "early_days";
export type ForecastLevel = "safe" | "yellow" | "red";
export type ForecastConfidence = "low" | "medium" | "high";

export type BalancePoint = {
  day: number;
  /** Saldo aktual sampai hari ini; null setelah hari ini. */
  actual: number | null;
  /** Proyeksi saldo; null sebelum hari ini. */
  projected: number | null;
};

export type Forecast = {
  state: ForecastState;
  level: ForecastLevel;
  confidence: ForecastConfidence;
  monthlyIncome: number;
  extraIncome: number;
  spentThisMonth: number;
  remaining: number;
  remainingDays: number;
  todayDay: number;
  daysInMonth: number;
  /** Rata-rata harian berbobot data terbaru. */
  weightedAverage: number;
  /** Kemiringan pengeluaran per hari (positif = makin boros). */
  trendPerDay: number;
  /** Laju proyeksi per hari (rata-rata + tren, sudah dibatasi). */
  burnPerDay: number;
  /** Batas aman pengeluaran per hari setelah menyisihkan tagihan rutin. */
  safePerDay: number;
  /** Total tagihan rutin yang belum dibayar bulan ini. */
  scheduledRemaining: number;
  /** Tanggal (1–31) proyeksi uang habis; null bila cukup sampai akhir bulan. */
  runOutDay: number | null;
  /** Tanggal paling cepat / paling lambat uang habis (rentang kepercayaan). */
  earliestDay: number | null;
  latestDay: number | null;
  /** Hari tanpa uang setelah habis (0 bila aman). */
  daysShort: number;
  daysCovered: number;
  transactionCount: number;
  budgetOver: boolean;
  budgets: BudgetProgress[];
};

type SpendStats = {
  average: number;
  trend: number;
  daysCovered: number;
  transactionCount: number;
  /** Total harian dari hari terlama ke hari ini. */
  series: number[];
};

function dayStart(date: Date): Date {
  return startOfWIBDay(date);
}

export function diffInDays(later: Date, earlier: Date): number {
  return Math.round((dayStart(later).getTime() - dayStart(earlier).getTime()) / MS_PER_DAY);
}

function dayKey(date: Date): string {
  const { year, month, day } = wibParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function linearSlope(values: number[]): number {
  const n = values.length;
  if (n < 5) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / n;
  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = i - meanX;
    numerator += dx * (values[i] - meanY);
    denominator += dx * dx;
  }
  return denominator === 0 ? 0 : numerator / denominator;
}

/** Rata-rata berbobot + tren dari data harian terakhir. */
export function computeSpendStats(points: DailySpend[], today: Date): SpendStats {
  const valid = points.filter((point) => point.amount >= 0 && diffInDays(today, point.date) >= 0);
  if (valid.length === 0) {
    return { average: 0, trend: 0, daysCovered: 0, transactionCount: 0, series: [] };
  }

  const totalsByDay = new Map<string, number>();
  let earliest = dayStart(today);
  for (const point of valid) {
    const key = dayKey(point.date);
    totalsByDay.set(key, (totalsByDay.get(key) ?? 0) + point.amount);
    const start = dayStart(point.date);
    if (start.getTime() < earliest.getTime()) earliest = start;
  }

  const spanDays = Math.min(FORECAST_WINDOW_DAYS, diffInDays(today, earliest) + 1);
  let weightedSum = 0;
  let weightTotal = 0;
  const series: number[] = [];

  for (let age = 0; age < spanDays; age += 1) {
    const date = new Date(dayStart(today).getTime() - age * MS_PER_DAY);
    const amount = totalsByDay.get(dayKey(date)) ?? 0;
    const weight = RECENCY_DECAY ** age;
    weightedSum += amount * weight;
    weightTotal += weight;
    series.push(amount);
  }

  // series dibangun dari hari ini ke belakang; balik agar kronologis.
  series.reverse();

  return {
    average: weightTotal > 0 ? weightedSum / weightTotal : 0,
    trend: linearSlope(series),
    daysCovered: spanDays,
    transactionCount: valid.length,
    series,
  };
}

/** Laju proyeksi: rata-rata berbobot ditambah tren yang dibatasi. */
export function computeBurnPerDay(stats: SpendStats): number {
  const cap = stats.average * 0.3;
  const trend = Math.max(-cap, Math.min(cap, stats.trend));
  return Math.max(0, Math.round(stats.average + trend));
}

function scheduledTotalForDay(scheduled: ScheduledExpense[], day: number): number {
  return scheduled
    .filter((item) => item.dayOfMonth === day)
    .reduce((sum, item) => sum + item.amount, 0);
}

/** Simulasi saldo hari demi hari; kembalikan tanggal habis (null = aman). */
export function simulateRunOutDay(
  remaining: number,
  burnPerDay: number,
  scheduled: ScheduledExpense[],
  todayDay: number,
  daysInMonth: number,
): number | null {
  if (remaining <= 0) return todayDay;
  let balance = remaining;
  for (let day = todayDay; day <= daysInMonth; day += 1) {
    const outflow = burnPerDay + scheduledTotalForDay(scheduled, day);
    if (balance < outflow) return day;
    balance -= outflow;
  }
  return null;
}

export function computeForecast(input: ForecastInput): Forecast {
  const { day: todayDay } = wibParts(input.today);
  const daysInMonth = input.daysInMonth;
  const remainingDays = Math.max(1, daysInMonth - todayDay + 1);
  const stats = computeSpendStats(input.dailySpend, input.today);
  const burnPerDay = computeBurnPerDay(stats);
  const remaining = input.monthlyIncome + input.extraIncome - input.monthSpent;

  const upcoming = input.scheduled.filter((item) => item.dayOfMonth >= todayDay);
  const scheduledRemaining = upcoming.reduce((sum, item) => sum + item.amount, 0);

  const runOutDay = simulateRunOutDay(remaining, burnPerDay, upcoming, todayDay, daysInMonth);
  const earliestDay = simulateRunOutDay(
    remaining,
    Math.round(burnPerDay * 1.3),
    upcoming,
    todayDay,
    daysInMonth,
  );
  const latestDay = simulateRunOutDay(
    remaining,
    Math.round(burnPerDay * 0.7),
    upcoming,
    todayDay,
    daysInMonth,
  );

  const budgetOver = input.budgets.some((budget) => budget.amount > 0 && budget.spent > budget.amount);

  const state: ForecastState =
    input.monthlyIncome <= 0
      ? "no_income"
      : stats.daysCovered === 0
        ? "no_data"
        : stats.daysCovered < MIN_DAYS_FOR_PREDICTION
          ? "early_days"
          : "ok";

  let level: ForecastLevel = "safe";
  if (remaining <= 0 || budgetOver) {
    level = "red";
  } else if (runOutDay !== null) {
    level = daysInMonth - runOutDay > EARLY_WARNING_DAYS ? "red" : "yellow";
  }

  const confidence: ForecastConfidence =
    stats.daysCovered >= 14 && stats.transactionCount >= 20
      ? "high"
      : stats.daysCovered >= 7 && stats.transactionCount >= 8
        ? "medium"
        : "low";

  const safePerDay = Math.max(
    0,
    Math.floor((Math.max(remaining, 0) - scheduledRemaining) / remainingDays),
  );

  const daysShort = runOutDay === null ? 0 : Math.max(0, daysInMonth - runOutDay);

  return {
    state,
    level,
    confidence,
    monthlyIncome: input.monthlyIncome,
    extraIncome: input.extraIncome,
    spentThisMonth: input.monthSpent,
    remaining,
    remainingDays,
    todayDay,
    daysInMonth,
    weightedAverage: Math.round(stats.average),
    trendPerDay: Math.round(stats.trend),
    burnPerDay,
    safePerDay,
    scheduledRemaining,
    runOutDay,
    earliestDay: earliestDay ?? runOutDay,
    latestDay: latestDay ?? runOutDay,
    daysShort,
    daysCovered: stats.daysCovered,
    transactionCount: stats.transactionCount,
    budgetOver,
    budgets: input.budgets,
  };
}

/** Deret saldo untuk grafik: aktual sampai hari ini, proyeksi setelahnya. */
export function buildBalanceSeries(input: ForecastInput, forecast: Forecast): BalancePoint[] {
  const spendByDay = new Map<number, number>();
  for (const point of input.monthDailySpend) {
    const { day } = wibParts(point.date);
    spendByDay.set(day, (spendByDay.get(day) ?? 0) + point.amount);
  }

  let balance = input.monthlyIncome + input.extraIncome;
  const points: BalancePoint[] = [];
  const upcoming = input.scheduled.filter((item) => item.dayOfMonth >= forecast.todayDay);

  for (let day = 1; day <= forecast.daysInMonth; day += 1) {
    if (day <= forecast.todayDay) {
      balance -= spendByDay.get(day) ?? 0;
      points.push({
        day,
        actual: balance,
        projected: day === forecast.todayDay ? balance : null,
      });
    } else {
      balance -= forecast.burnPerDay + scheduledTotalForDay(upcoming, day);
      points.push({ day, actual: null, projected: balance });
    }
  }

  return points;
}
