import "server-only";

import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Kolom pengguna yang boleh dibaca admin. Sengaja tidak memuat data keuangan
 * (transaksi, penjualan, stok, utang, anggaran, dsb.).
 */
export const ADMIN_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  mode: true,
  createdAt: true,
} as const;

export const ADMIN_USERS_PAGE_SIZE = 20;
export const ADMIN_SEARCH_MAX_LENGTH = 80;

export function normalizeUserSearch(raw: string | null | undefined): string {
  return (raw ?? "").trim().slice(0, ADMIN_SEARCH_MAX_LENGTH);
}

export function userSearchWhere(query: string): Prisma.UserWhereInput {
  const q = normalizeUserSearch(query);
  if (!q) return {};
  return { OR: [{ email: { contains: q } }, { name: { contains: q } }] };
}

/** Batasi nomor halaman ke 1..pageCount (halaman kosong/aneh jadi 1). */
export function clampPage(raw: string | number | null | undefined, pageCount: number): number {
  const parsed = typeof raw === "number" ? raw : Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  const max = Math.max(1, Math.floor(pageCount));
  return Math.min(Math.floor(parsed), max);
}

export type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  mode: string;
  createdAt: Date;
  pro: boolean;
  proEndsAt: Date | null;
};

export type AdminUserList = {
  query: string;
  page: number;
  pageCount: number;
  total: number;
  rows: AdminUserRow[];
};

export async function listUsersForAdmin(
  prisma: PrismaClient,
  options: { query?: string; page?: string | number; now?: Date } = {},
): Promise<AdminUserList> {
  const now = options.now ?? new Date();
  const query = normalizeUserSearch(options.query);
  const where = userSearchWhere(query);

  const total = await prisma.user.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE));
  const page = clampPage(options.page, pageCount);

  const users = await prisma.user.findMany({
    where,
    select: ADMIN_USER_SELECT,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * ADMIN_USERS_PAGE_SIZE,
    take: ADMIN_USERS_PAGE_SIZE,
  });

  const ids = users.map((user) => user.id);
  const activeSubs =
    ids.length === 0
      ? []
      : await prisma.subscription.findMany({
          where: { userId: { in: ids }, endsAt: { gt: now } },
          select: { userId: true, endsAt: true },
          orderBy: { endsAt: "desc" },
        });

  const endsByUser = new Map<string, Date>();
  for (const sub of activeSubs) {
    if (!endsByUser.has(sub.userId)) endsByUser.set(sub.userId, sub.endsAt);
  }

  return {
    query,
    page,
    pageCount,
    total,
    rows: users.map((user) => {
      const proEndsAt = endsByUser.get(user.id) ?? null;
      return { ...user, pro: proEndsAt !== null, proEndsAt };
    }),
  };
}
