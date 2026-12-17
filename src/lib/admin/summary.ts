import "server-only";

/** Ringkasan admin: fungsi murni agar mudah diuji tanpa DB. */

export const NEW_USER_WINDOW_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Batas waktu pengguna dianggap "baru" (createdAt >= cutoff). */
export function newUserCutoff(now: Date, days: number = NEW_USER_WINDOW_DAYS): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

export type PaidRevenueRow = {
  /** Harga paket (`Plan.priceRupiah`), bukan nominal berkode unik. */
  priceRupiah: number;
  paidAt: Date | null;
};

/**
 * Total pendapatan dari pembayaran PAID berdasarkan harga paket.
 * `since` opsional: hanya hitung pembayaran yang dibayar pada/sejak waktu itu.
 */
export function paidRevenue(rows: readonly PaidRevenueRow[], since: Date | null = null): number {
  let total = 0;
  for (const row of rows) {
    if (!row.paidAt) continue;
    if (since !== null && row.paidAt.getTime() < since.getTime()) continue;
    if (!Number.isFinite(row.priceRupiah) || row.priceRupiah <= 0) continue;
    total += row.priceRupiah;
  }
  return total;
}
