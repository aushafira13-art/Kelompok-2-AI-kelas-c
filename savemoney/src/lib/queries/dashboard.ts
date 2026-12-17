import "server-only";
import { prisma } from "@/lib/db";
import { remainingDaysInMonth, startOfWIBDay, wibMonthRange } from "@/lib/date";

export type DashboardSummary = {
  monthlyIncome: number;
  spentThisMonth: number;
  spentToday: number;
  transactionCount: number;
  remaining: number;
  daysLeft: number;
  elapsedDays: number;
  averagePerDay: number;
  safePerDay: number;
  usedRatio: number;
  /** "empty" = belum ada pengeluaran sama sekali. */
  state: "empty" | "safe" | "tight" | "over";
};

export async function getDashboardSummary(user: {
  id: string;
  monthlyIncome: number;
}): Promise<DashboardSummary> {
  const now = new Date();
  const { start, end, daysInMonth } = wibMonthRange(now);
  const todayStart = startOfWIBDay(now);

  const [monthAgg, todayAgg, transactionCount] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "personal", date: { gte: start, lte: end } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        type: "personal",
        date: { gte: todayStart, lte: now },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.count({
      where: { userId: user.id, type: "personal", date: { gte: start, lte: end } },
    }),
  ]);

  const spentThisMonth = monthAgg._sum.amount ?? 0;
  const spentToday = todayAgg._sum.amount ?? 0;
  const monthlyIncome = user.monthlyIncome;
  const remaining = monthlyIncome - spentThisMonth;
  const daysLeft = remainingDaysInMonth(now);
  const elapsedDays = Math.max(1, daysInMonth - daysLeft + 1);
  const averagePerDay = Math.round(spentThisMonth / elapsedDays);
  const safePerDay = Math.max(0, Math.floor(remaining / daysLeft));
  const usedRatio = monthlyIncome > 0 ? spentThisMonth / monthlyIncome : 0;

  const state: DashboardSummary["state"] =
    transactionCount === 0
      ? "empty"
      : remaining <= 0 || usedRatio >= 1
        ? "over"
        : usedRatio >= 0.8
          ? "tight"
          : "safe";

  return {
    monthlyIncome,
    spentThisMonth,
    spentToday,
    transactionCount,
    remaining,
    daysLeft,
    elapsedDays,
    averagePerDay,
    safePerDay,
    usedRatio,
    state,
  };
}

export type RecentTransaction = {
  id: string;
  amount: number;
  merchant: string | null;
  note: string | null;
  date: Date;
  categoryName: string;
  categoryIcon: string;
};

export async function getRecentTransactions(
  userId: string,
  take = 5,
): Promise<RecentTransaction[]> {
  const rows = await prisma.transaction.findMany({
    where: { userId, type: "personal" },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take,
    select: {
      id: true,
      amount: true,
      merchant: true,
      note: true,
      date: true,
      category: { select: { name: true, icon: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    amount: row.amount,
    merchant: row.merchant,
    note: row.note,
    date: row.date,
    categoryName: row.category?.name ?? "Lainnya",
    categoryIcon: row.category?.icon ?? "📦",
  }));
}
