import "server-only";

import { notFound, redirect } from "next/navigation";

import { getCurrentUser, type CurrentUser } from "@/lib/auth/current-user";
import { getAdminEmails, isAdminEmail } from "@/lib/payments/config";

/**
 * Otorisasi admin langganan berdasarkan `ADMIN_EMAILS` (tanpa beda huruf
 * besar/kecil). Pemeriksaan selalu di server, dipakai halaman dan aksi.
 */

export function isAdminUser(user: { email: string } | null | undefined): boolean {
  if (!user) return false;
  return isAdminEmail(user.email, getAdminEmails());
}

/**
 * Halaman admin: belum masuk → `/login`, sudah masuk tapi bukan admin → 404
 * (tidak membocorkan keberadaan halaman).
 */
export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdminUser(user)) notFound();
  return user;
}

/** Aksi admin: aturan yang sama dengan halaman, wajib dicek di server. */
export async function requireAdminAction(): Promise<CurrentUser> {
  return requireAdminPage();
}
