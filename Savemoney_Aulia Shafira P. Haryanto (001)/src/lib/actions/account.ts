"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { deleteAccountData } from "@/lib/account/delete";
import { requireUser } from "@/lib/auth/current-user";
import { clearSessionCookie } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export type DeleteAccountState = { error: string } | null;

const deleteSchema = z.object({
  password: z.string().min(1).max(200),
  confirm: z.literal("HAPUS"),
});

/**
 * Hapus akun milik pengguna yang sedang login. Wajib kata sandi + ketik "HAPUS".
 * Penghapusan berurutan tanpa `$transaction` (D1) dan aman diulang; kalau
 * pengguna sudah tidak ada, aksi tetap membersihkan sesi lalu ke beranda.
 */
export async function deleteAccountAction(
  _prev: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const user = await requireUser();

  const limit = await rateLimit(`hapus-akun:${user.id}`, { limit: 5, windowMs: 15 * 60_000 });
  if (!limit.ok) {
    return { error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  }

  const password = formData.get("password");
  const confirm = formData.get("confirm");
  const parsed = deleteSchema.safeParse({
    password: typeof password === "string" ? password : "",
    confirm: typeof confirm === "string" ? confirm.trim().toUpperCase() : "",
  });
  if (!parsed.success) {
    return { error: "Ketik HAPUS untuk konfirmasi dan isi kata sandimu." };
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!account) {
    await clearSessionCookie();
    redirect("/");
  }

  const valid = await verifyPassword(parsed.data.password, account.passwordHash);
  if (!valid) {
    return { error: "Kata sandi salah. Akun tidak dihapus." };
  }

  await deleteAccountData(prisma, user.id);
  await clearSessionCookie();
  redirect("/");
}
