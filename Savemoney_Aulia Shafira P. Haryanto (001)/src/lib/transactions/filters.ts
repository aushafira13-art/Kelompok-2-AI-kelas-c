import { endOfWIBDay, fromDateInputValue, isValidDateInput } from "@/lib/date";

export { isValidDateInput };

export const TRANSACTION_PAGE_SIZE = 20;
/** Ambang "pengeluaran kecil" (rupiah). */
export const SMALL_EXPENSE_MAX = 25_000;

export type TransactionType = "personal" | "business";

export type TransactionFilters = {
  q: string;
  categoryId: string | null;
  type: TransactionType | "all";
  /** "YYYY-MM-DD" (WIB), sudah tervalidasi. */
  from: string | null;
  to: string | null;
  page: number;
};

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_QUERY_LENGTH = 60;
const MAX_PAGE = 10_000;

type SearchParamsInput = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Ubah searchParams mentah menjadi filter yang aman dipakai query.
 * Nilai tidak valid diabaikan, bukan melempar error, agar URL aneh tetap
 * menampilkan daftar (dengan filter default).
 */
export function parseTransactionFilters(input: SearchParamsInput): TransactionFilters {
  const q = (single(input.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH);

  const rawCategory = (single(input.category) ?? "").trim();
  const categoryId = ID_RE.test(rawCategory) ? rawCategory : null;

  const rawType = single(input.type);
  const type: TransactionFilters["type"] =
    rawType === "personal" || rawType === "business" ? rawType : "all";

  let from = single(input.from)?.trim() ?? null;
  if (from && !isValidDateInput(from)) from = null;

  let to = single(input.to)?.trim() ?? null;
  if (to && !isValidDateInput(to)) to = null;

  // Rentang terbalik ditukar supaya hasilnya tetap masuk akal.
  if (from && to && from > to) {
    [from, to] = [to, from];
  }

  const rawPage = Number(single(input.page));
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 ? Math.min(rawPage, MAX_PAGE) : 1;

  return { q, categoryId, type, from, to, page };
}

export function hasActiveFilters(filters: TransactionFilters): boolean {
  return Boolean(filters.q || filters.categoryId || filters.type !== "all" || filters.from || filters.to);
}

/**
 * Bentuk `where` Prisma. Sengaja tidak mengimpor tipe Prisma agar modul ini
 * murni dan bisa diuji tanpa database.
 */
export type TransactionWhere = {
  userId: string;
  type?: TransactionType;
  categoryId?: string;
  OR?: Array<{ merchant: { contains: string } } | { note: { contains: string } }>;
  date?: { gte?: Date; lte?: Date };
};

export function buildTransactionWhere(
  userId: string,
  filters: TransactionFilters,
): TransactionWhere {
  const where: TransactionWhere = { userId };

  if (filters.type !== "all") where.type = filters.type;
  if (filters.categoryId) where.categoryId = filters.categoryId;
  if (filters.q) {
    where.OR = [
      { merchant: { contains: filters.q } },
      { note: { contains: filters.q } },
    ];
  }

  if (filters.from || filters.to) {
    where.date = {};
    if (filters.from) where.date.gte = fromDateInputValue(filters.from);
    if (filters.to) where.date.lte = endOfWIBDay(fromDateInputValue(filters.to));
  }

  return where;
}

/** Query string untuk link paginasi / tombol reset. */
export function buildFilterQuery(
  filters: TransactionFilters,
  overrides: Partial<TransactionFilters> = {},
): string {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();

  if (merged.q) params.set("q", merged.q);
  if (merged.categoryId) params.set("category", merged.categoryId);
  if (merged.type !== "all") params.set("type", merged.type);
  if (merged.from) params.set("from", merged.from);
  if (merged.to) params.set("to", merged.to);
  if (merged.page > 1) params.set("page", String(merged.page));

  return params.toString();
}
