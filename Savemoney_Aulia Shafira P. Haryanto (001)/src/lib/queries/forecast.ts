import "server-only";
import { forecastNarrative, type ForecastNarrative } from "@/lib/ai/forecast-note";
import { prisma } from "@/lib/db";
import { addDays, monthKey, startOfWIBDay, wibMonthRange, wibParts } from "@/lib/date";
import {
  buildBalanceSeries,
  computeForecast,
  type BalancePoint,
  type BudgetProgress,
  type DailySpend,
  type Forecast,
  type ScheduledExpense,
} from "@/lib/forecast/forecast";
import { forecastCopy, type ForecastCopy } from "@/lib/forecast/messages";
import { detectScheduledExpenses } from "@/lib/forecast/scheduled";

/** Riwayat untuk mendeteksi tagihan rutin (butuh minimal 2 bulan). */
const HISTORY_DAYS = 90;
/** Jendela rata-rata harian; lebih pendek dari riwayat deteksi. */
const WINDOW_DAYS = 35;
const NARRATIVE_TTL_MS = 10 * 60 * 1000;
const NARRATIVE_CACHE_LIMIT = 200;

export type DashboardForecast = {
  forecast: Forecast;
  copy: ForecastCopy;
  narrative: ForecastNarrative;
  series: BalancePoint[];
  budgets: BudgetProgress[];
  scheduled: ScheduledExpense[];
};

type NarrativeCacheEntry = { expiresAt: number; value: ForecastNarrative };
const narrativeCache = new Map<string, NarrativeCacheEntry>();

function cachedNarrative(key: string): ForecastNarrative | null {
  const entry = narrativeCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    narrativeCache.delete(key);
    return null;
  }
  return entry.value;
}

function storeNarrative(key: string, value: ForecastNarrative) {
  if (narrativeCache.size >= NARRATIVE_CACHE_LIMIT) {
    const oldest = narrativeCache.keys().next().value;
    if (oldest) narrativeCache.delete(oldest);
  }
  narrativeCache.set(key, { expiresAt: Date.now() + NARRATIVE_TTL_MS, value });
}

/** Ringkasan data untuk satu halaman dashboard (query + hitung, tanpa AI). */
export async function getDashboardForecast(user: {
  id: string;
  monthlyIncome: number;
}): Promise<DashboardForecast> {
  const now = new Date();
  const { start, end, daysInMonth } = wibMonthRange(now);
  const { day: todayDay } = wibParts(now);
  const historyStart = startOfWIBDay(addDays(now, -HISTORY_DAYS));
  const windowStart = startOfWIBDay(addDays(now, -WINDOW_DAYS));

  const [history, budgetRows, incomeRows, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId: user.id, type: "personal", date: { gte: historyStart, lte: now } },
      select: { date: true, amount: true, categoryId: true },
      orderBy: { date: "asc" },
    }),
    prisma.budget.findMany({
      where: { userId: user.id, period: monthKey(now) },
      select: {
        categoryId: true,
        amount: true,
        category: { select: { name: true, icon: true } },
      },
    }),
    prisma.income.findMany({
      where: { userId: user.id, date: { gte: start, lte: end } },
      select: { amount: true, label: true },
    }),
    prisma.category.findMany({
      where: { userId: user.id },
      select: { id: true, name: true },
    }),
  ]);

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const detected = detectScheduledExpenses(history, { categoryNames, today: now });
  const routineIds = new Set(
    detected.map((item) => item.categoryId).filter((id): id is string => Boolean(id)),
  );

  const monthRows = history.filter((row) => row.date >= start);
  const monthSpent = monthRows.reduce((sum, row) => sum + row.amount, 0);

  const monthDailySpend: DailySpend[] = monthRows.map((row) => ({ date: row.date, amount: row.amount }));
  const dailySpend: DailySpend[] = history
    .filter((row) => row.date >= windowStart)
    .filter((row) => !(row.categoryId && routineIds.has(row.categoryId)))
    .map((row) => ({ date: row.date, amount: row.amount }));

  const spentByCategory = new Map<string, number>();
  for (const row of monthRows) {
    if (!row.categoryId) continue;
    spentByCategory.set(row.categoryId, (spentByCategory.get(row.categoryId) ?? 0) + row.amount);
  }

  const budgets: BudgetProgress[] = budgetRows
    .filter((budget) => budget.amount > 0)
    .map((budget) => ({
      categoryId: budget.categoryId,
      name: budget.category.name,
      icon: budget.category.icon,
      amount: budget.amount,
      spent: spentByCategory.get(budget.categoryId) ?? 0,
    }))
    .sort((a, b) => b.spent / b.amount - a.spent / a.amount);

  const extraIncome = incomeRows
    .filter((income) => !/uang saku/i.test(income.label))
    .reduce((sum, income) => sum + income.amount, 0);

  const scheduled: ScheduledExpense[] = detected
    .filter((item) => !item.paidThisMonth && item.dayOfMonth >= todayDay)
    .map((item) => ({
      label: item.label,
      amount: item.amount,
      dayOfMonth: item.dayOfMonth,
      categoryId: item.categoryId,
    }));

  const input = {
    today: now,
    monthlyIncome: user.monthlyIncome,
    extraIncome,
    monthSpent,
    daysInMonth,
    dailySpend,
    monthDailySpend,
    scheduled,
    budgets,
  };

  const forecast = computeForecast(input);
  const copy = forecastCopy(forecast, now);
  const series = buildBalanceSeries(input, forecast);

  const cacheKey = [
    user.id,
    monthKey(now),
    todayDay,
    forecast.state,
    forecast.level,
    forecast.remaining,
    forecast.safePerDay,
    forecast.runOutDay ?? "safe",
    forecast.budgetOver ? "over" : "ok",
  ].join(":");
  let narrative = cachedNarrative(cacheKey);
  if (!narrative) {
    narrative = await forecastNarrative(user.id, forecast, now);
    storeNarrative(cacheKey, narrative);
  }

  return {
    forecast,
    copy,
    narrative,
    series,
    budgets,
    scheduled,
  };
}

export type BudgetSetting = {
  categoryId: string;
  name: string;
  icon: string;
  amount: number;
  spent: number;
};

/** Data untuk form anggaran di Pengaturan. */
export async function getBudgetSettings(user: { id: string }): Promise<{
  period: string;
  items: BudgetSetting[];
  total: number;
  spentTotal: number;
}> {
  const now = new Date();
  const period = monthKey(now);
  const { start, end } = wibMonthRange(now);

  const [categories, budgets, monthRows] = await Promise.all([
    prisma.category.findMany({
      where: { userId: user.id, isArchived: false },
      select: { id: true, name: true, icon: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.budget.findMany({
      where: { userId: user.id, period },
      select: { categoryId: true, amount: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id, type: "personal", date: { gte: start, lte: end } },
      select: { categoryId: true, amount: true },
    }),
  ]);

  const budgetByCategory = new Map(budgets.map((budget) => [budget.categoryId, budget.amount]));
  const spentByCategory = new Map<string, number>();
  for (const row of monthRows) {
    if (!row.categoryId) continue;
    spentByCategory.set(row.categoryId, (spentByCategory.get(row.categoryId) ?? 0) + row.amount);
  }

  const items = categories.map((category) => ({
    categoryId: category.id,
    name: category.name,
    icon: category.icon,
    amount: budgetByCategory.get(category.id) ?? 0,
    spent: spentByCategory.get(category.id) ?? 0,
  }));

  return {
    period,
    items,
    total: items.reduce((sum, item) => sum + item.amount, 0),
    spentTotal: items.reduce((sum, item) => sum + item.spent, 0),
  };
}
