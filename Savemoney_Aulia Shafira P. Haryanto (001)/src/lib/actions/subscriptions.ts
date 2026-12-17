"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { requireAdminAction } from "@/lib/auth/admin";
import { isQrisConfigured } from "@/lib/payments/config";
import {
  approvePayment,
  createPayment,
  expireStalePayments,
  isPaymentExpired,
  PAYMENT_STATUS,
  type CreatePaymentOutcome,
} from "@/lib/payments/payments";
import { PaymentProviderError } from "@/lib/payments/provider";

const PATH = "/langganan";

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

/** Buat tagihan QRIS dinamis untuk paket pilihan lalu buka halaman bayar. */
export async function startSubscriptionAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  const planCode = text(formData, "planCode");
  if (!planCode) redirect(`${PATH}?error=plan_not_found`);
  if (!isQrisConfigured()) redirect(`${PATH}?error=qris`);

  let outcome: CreatePaymentOutcome;
  try {
    outcome = await createPayment(prisma, { userId: user.id, planCode });
  } catch (error) {
    if (
      error instanceof PaymentProviderError &&
      (error.code === "QRIS_NOT_CONFIGURED" || error.code === "QRIS_INVALID")
    ) {
      redirect(`${PATH}?error=qris`);
    }
    throw error;
  }

  if (!outcome.ok) redirect(`${PATH}?error=${outcome.reason.toLowerCase()}`);
  redirect(`/langganan/bayar/${outcome.payment.id}`);
}

/** Buat ulang tagihan dari paket yang sama setelah kedaluwarsa/ditolak. */
export async function recreatePaymentAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  const paymentId = text(formData, "paymentId");
  if (!paymentId) redirect(PATH);

  const payment = await prisma.payment.findFirst({
    where: { id: paymentId, userId: user.id },
    include: { plan: true },
  });
  if (!payment) redirect(PATH);

  if (payment.status === PAYMENT_STATUS.pending) {
    if (!isPaymentExpired(payment, new Date())) redirect(`/langganan/bayar/${payment.id}`);
    await expireStalePayments(prisma, new Date(), user.id);
  } else if (payment.status === PAYMENT_STATUS.paid) {
    redirect(`/langganan/bayar/${payment.id}`);
  }

  if (!isQrisConfigured()) redirect(`${PATH}?error=qris`);

  let outcome: CreatePaymentOutcome;
  try {
    outcome = await createPayment(prisma, { userId: user.id, planCode: payment.plan.code });
  } catch (error) {
    if (
      error instanceof PaymentProviderError &&
      (error.code === "QRIS_NOT_CONFIGURED" || error.code === "QRIS_INVALID")
    ) {
      redirect(`${PATH}?error=qris`);
    }
    throw error;
  }

  if (!outcome.ok) redirect(`${PATH}?error=${outcome.reason.toLowerCase()}`);
  redirect(`/langganan/bayar/${outcome.payment.id}`);
}

export type PaymentNoteState = { ok?: boolean; error?: string; message?: string } | null;

const noteSchema = z.object({
  paymentId: z.string().trim().min(1),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter."),
});

/** Simpan catatan opsional (nama pengirim atau jam bayar) pada tagihan PENDING milik sendiri. */
export async function updatePaymentNoteAction(
  _prev: PaymentNoteState,
  formData: FormData,
): Promise<PaymentNoteState> {
  const user = await requireOnboardedUser();
  const parsed = noteSchema.safeParse({
    paymentId: text(formData, "paymentId"),
    note: text(formData, "note"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Catatan tidak valid." };
  }

  const result = await prisma.payment.updateMany({
    where: { id: parsed.data.paymentId, userId: user.id, status: PAYMENT_STATUS.pending },
    data: { note: parsed.data.note || null },
  });
  if (result.count === 0) {
    return { ok: false, error: "Tagihan tidak ditemukan atau sudah tidak menunggu pembayaran." };
  }

  revalidatePath(`/langganan/bayar/${parsed.data.paymentId}`);
  revalidatePath("/admin/pembayaran");
  return { ok: true, message: "Catatan tersimpan untuk dicocokkan admin." };
}

/** Setujui pembayaran (admin). Idempoten: klik ganda tidak memperpanjang dua kali. */
export async function approvePaymentAdminAction(formData: FormData): Promise<void> {
  const admin = await requireAdminAction();
  const paymentId = text(formData, "paymentId");
  if (!paymentId) redirect("/admin/pembayaran");

  const result = await approvePayment(prisma, { paymentId, adminEmail: admin.email });
  revalidatePath("/admin/pembayaran");
  revalidatePath(PATH);
  redirect(`/admin/pembayaran?hasil=${result.status}`);
}

/** Tolak pembayaran (admin). Hanya tagihan PENDING yang berubah; ulangan tidak berefek. */
export async function rejectPaymentAdminAction(formData: FormData): Promise<void> {
  await requireAdminAction();
  const paymentId = text(formData, "paymentId");
  if (!paymentId) redirect("/admin/pembayaran");

  const result = await prisma.payment.updateMany({
    where: { id: paymentId, status: PAYMENT_STATUS.pending },
    data: { status: PAYMENT_STATUS.rejected },
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath(PATH);
  redirect(`/admin/pembayaran?hasil=${result.count > 0 ? "rejected" : "not_pending"}`);
}
