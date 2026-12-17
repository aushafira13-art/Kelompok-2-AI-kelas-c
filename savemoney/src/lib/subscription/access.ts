import "server-only";

import { redirect } from "next/navigation";
import type { PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/db";
import { getActiveSubscription, isSubscriptionActive } from "@/lib/payments/payments";

/**
 * Pembatasan fitur paket Gratis vs Pro.
 *
 * Satu-satunya sumber kebenaran: `isPro(user)` membaca langganan aktif
 * (`endsAt > now`) dari tabel Subscription. Fitur Pro yang terkunci
 * mengarahkan pengguna ke `/langganan?fitur=<kunci>` dengan pesan jelas;
 * data yang sudah ada tidak pernah dihapus.
 */

export const PRO_FEATURES = {
  eventBudget: "anggaran-acara",
  csvExport: "ekspor-csv",
  weeklyMonthlyReport: "laporan",
  hpp: "hpp",
  preorder: "pre-order",
  cashClose: "tutup-kasir",
  unlimitedProducts: "produk",
} as const;

export type ProFeature = keyof typeof PRO_FEATURES;
export type ProFeatureKey = (typeof PRO_FEATURES)[ProFeature];

export const PRO_FEATURE_MESSAGES: Record<ProFeatureKey, string> = {
  "anggaran-acara":
    "Anggaran acara termasuk fitur Pro. Anggaran lama tetap tersimpan, tetapi membuat atau mengubah anggaran butuh langganan Pro.",
  "ekspor-csv": "Ekspor CSV termasuk fitur Pro. Upgrade untuk mengunduh anggaran acara sebagai CSV.",
  laporan: "Laporan mingguan dan bulanan termasuk fitur Pro. Laporan harian tetap gratis.",
  hpp: "Kalkulator HPP termasuk fitur Pro. Resep dan HPP lama tetap tersimpan.",
  "pre-order": "Pre-order termasuk fitur Pro. Pesanan lama tetap tersimpan.",
  "tutup-kasir": "Tutup kasir termasuk fitur Pro. Riwayat tutup kasir lama tetap tersimpan.",
  produk: "Paket Gratis dibatasi 20 produk aktif. Nonaktifkan produk lain atau upgrade ke Pro untuk produk tanpa batas.",
};

/** Pesan untuk kunci fitur dari query string; null bila kunci tidak dikenal. */
export function proFeatureMessage(key: string | null | undefined): string | null {
  if (!key) return null;
  return key in PRO_FEATURE_MESSAGES ? PRO_FEATURE_MESSAGES[key as ProFeatureKey] : null;
}

export type ProCheckOptions = {
  now?: Date;
  db?: PrismaClient;
};

/**
 * Satu-satunya helper paket: Pro bila pengguna punya langganan aktif
 * (`endsAt > now`). `options` dipakai tes untuk menyuntikkan waktu/database.
 */
export async function isPro(user: { id: string }, options: ProCheckOptions = {}): Promise<boolean> {
  const now = options.now ?? new Date();
  const db = options.db ?? prisma;
  const active = await getActiveSubscription(db, user.id, now);
  return active !== null && isSubscriptionActive(active.endsAt, now);
}

export type Membership = {
  pro: boolean;
  endsAt: Date | null;
};

/** Paket pengguna + tanggal berakhir langganan aktif (null bila Gratis). */
export async function getMembership(
  user: { id: string },
  options: ProCheckOptions = {},
): Promise<Membership> {
  const now = options.now ?? new Date();
  const db = options.db ?? prisma;
  const active = await getActiveSubscription(db, user.id, now);
  const pro = active !== null && isSubscriptionActive(active.endsAt, now);
  return { pro, endsAt: pro && active ? active.endsAt : null };
}

/**
 * Gerbang fitur Pro untuk halaman dan aksi server. Bila bukan Pro, pengguna
 * diarahkan ke halaman langganan dengan pesan fitur yang jelas.
 */
export async function requirePro(
  user: { id: string },
  feature: ProFeature,
  options: ProCheckOptions = {},
): Promise<void> {
  if (!(await isPro(user, options))) {
    redirect(`/langganan?fitur=${PRO_FEATURES[feature]}`);
  }
}
