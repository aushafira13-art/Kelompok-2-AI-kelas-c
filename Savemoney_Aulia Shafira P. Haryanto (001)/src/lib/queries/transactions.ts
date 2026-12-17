import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { wibMonthRange } from "@/lib/date";
import {
  buildTransactionWhere,
  SMALL_EXPENSE_MAX,
  TRANSACTION_PAGE_SIZE,
  type TransactionFilters,
} from "@/lib/transactions/filters";

export type TransactionListItem = {
  id: string;
  amount: number;
  type: string;
  source: string;
  date: Date;
  merchant: string | null;
  note: string | null;
  categoryId: string | null;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
};

export type TransactionListResult = {
  items: TransactionListItem[];
  total: number;
  totalAmount: number;
  page: number;
  pageCount: number;
  pageSize: number;
};

/** Daftar transaksi milik satu pengguna, sudah difilter & dipaginasi. */
export async function listTransactions(
  userId: string,
  filters: TransactionFilters,
): Promise<TransactionListResult> {
  const where = buildTransactionWhere(userId, filters) as Prisma.TransactionWhereInput;

  const [total, agg] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.aggregate({ where, _sum: { amount: true } }),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / TRANSACTION_PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page), pageCount);

  const rows = await prisma.transaction.findMany({
    where,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    skip: (page - 1) * TRANSACTION_PAGE_SIZE,
    take: TRANSACTION_PAGE_SIZE,
    select: {
      id: true,
      amount: true,
      type: true,
      source: true,
      date: true,
      merchant: true,
      note: true,
      categoryId: true,
      category: { select: { name: true, icon: true, color: true } },
    },
  });

  return {
    items: rows.map((row) => ({
      id: row.id,
      amount: row.amount,
      type: row.type,
      source: row.source,
      date: row.date,
      merchant: row.merchant,
      note: row.note,
      categoryId: row.categoryId,
      categoryName: row.category?.name ?? "Tanpa kategori",
      categoryIcon: row.category?.icon ?? "📦",
      categoryColor: row.category?.color ?? "#64748b",
    })),
    total,
    totalAmount: agg._sum.amount ?? 0,
    page,
    pageCount,
    pageSize: TRANSACTION_PAGE_SIZE,
  };
}

export type TransactionDetail = {
  id: string;
  amount: number;
  type: string;
  source: string;
  date: Date;
  merchant: string | null;
  note: string | null;
  rawInput: string | null;
  categoryId: string | null;
};

export async function getTransactionById(
  userId: string,
  id: string,
): Promise<TransactionDetail | null> {
  return prisma.transaction.findFirst({
    where: { id, userId },
    select: {
      id: true,
      amount: true,
      type: true,
      source: true,
      date: true,
      merchant: true,
      note: true,
      rawInput: true,
      categoryId: true,
    },
  });
}

export type CategoryOption = {
  id: string;
  slug: string;
  name: string;
  icon: string;
  color: string;
  isArchived: boolean;
  sortOrder: number;
};

export async function getCategories(
  userId: string,
  { includeArchived = false }: { includeArchived?: boolean } = {},
): Promise<CategoryOption[]> {
  return prisma.category.findMany({
    where: { userId, ...(includeArchived ? {} : { isArchived: false }) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      icon: true,
      color: true,
      isArchived: true,
      sortOrder: true,
    },
  });
}

export type CategoryWithCount = CategoryOption & { transactionCount: number };

export async function getCategoriesWithCounts(userId: string): Promise<CategoryWithCount[]> {
  const rows = await prisma.category.findMany({
    where: { userId },
    orderBy: [{ isArchived: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      icon: true,
      color: true,
      isArchived: true,
      sortOrder: true,
      _count: { select: { transactions: true } },
    },
  });

  return rows.map(({ _count, ...row }) => ({ ...row, transactionCount: _count.transactions }));
}

export type SmallExpensesSummary = {
  total: number;
  count: number;
  max: number;
};

/** Ringkasan pengeluaran kecil (< Rp25.000) bulan berjalan. */
export async function getSmallExpensesSummary(
  userId: string,
  max: number = SMALL_EXPENSE_MAX,
): Promise<SmallExpensesSummary> {
  const { start, end } = wibMonthRange(new Date());
  const where: Prisma.TransactionWhereInput = {
    userId,
    type: "personal",
    date: { gte: start, lte: end },
    amount: { lt: max },
  };

  const [agg, count] = await Promise.all([
    prisma.transaction.aggregate({ where, _sum: { amount: true } }),
    prisma.transaction.count({ where }),
  ]);

  return { total: agg._sum.amount ?? 0, count, max };
}
