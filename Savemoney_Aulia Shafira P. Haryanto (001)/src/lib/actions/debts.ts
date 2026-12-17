"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { fromDateInputValue } from "@/lib/date";
import { debtPaymentSchema, debtSchema } from "@/lib/splitbill/validation";
import { fieldErrorsFrom } from "@/lib/validation";

export type DebtFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: boolean;
} | null;

function toNumber(value: FormDataEntryValue | null): number {
  if (typeof value !== "string") return Number.NaN;
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : Number.NaN;
}

export async function createDebtAction(
  _prevState: DebtFormState,
  formData: FormData,
): Promise<DebtFormState> {
  const user = await requireOnboardedUser();

  const parsed = debtSchema.safeParse({
    direction: String(formData.get("direction") ?? "owed_to_me"),
    contactId: String(formData.get("contactId") ?? "") || null,
    contactName: String(formData.get("contactName") ?? ""),
    amount: toNumber(formData.get("amount")),
    description: String(formData.get("description") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const data = parsed.data;

  if (data.contactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: data.contactId, userId: user.id },
      select: { id: true },
    });
    if (!contact) return { error: "Kontak tidak ditemukan." };
  }

  try {
    await prisma.debt.create({
      data: {
        userId: user.id,
        contactId: data.contactId ?? null,
        contactName: data.contactName,
        direction: data.direction,
        amount: data.amount,
        description: data.description,
        dueDate: data.dueDate ? fromDateInputValue(data.dueDate) : null,
      },
    });
  } catch (error) {
    console.error("[utang] gagal menyimpan", error);
    return { error: "Gagal menyimpan catatan utang. Coba lagi." };
  }

  revalidatePath("/utang");
  revalidatePath("/kontak");
  return { saved: true };
}

/** Catat pembayaran (boleh sebagian). Nominal dibatasi sisa utang. */
export async function recordDebtPaymentAction(
  debtId: string,
  amount: number,
  note?: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireOnboardedUser();

  const parsed = debtPaymentSchema.safeParse({ debtId, amount, note: note ?? "" });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Nominal tidak valid." };
  }

  const debt = await prisma.debt.findFirst({
    where: { id: parsed.data.debtId, userId: user.id },
    select: { id: true, amount: true, payments: { select: { amount: true } } },
  });
  if (!debt) return { ok: false, error: "Catatan utang tidak ditemukan." };

  const paid = debt.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remaining = Math.max(0, debt.amount - paid);
  if (remaining === 0) return { ok: false, error: "Utang ini sudah lunas." };
  if (parsed.data.amount > remaining) {
    return { ok: false, error: `Nominal melebihi sisa utang (${remaining}).` };
  }

  try {
    await prisma.debtPayment.create({
      data: {
        debtId: debt.id,
        amount: parsed.data.amount,
        note: parsed.data.note,
      },
    });
  } catch (error) {
    console.error("[utang] gagal mencatat pembayaran", error);
    return { ok: false, error: "Gagal mencatat pembayaran. Coba lagi." };
  }

  revalidatePath("/utang");
  revalidatePath("/split-bill");
  return { ok: true };
}

export async function deleteDebtAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireOnboardedUser();
  try {
    const result = await prisma.debt.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) return { ok: false, error: "Catatan tidak ditemukan." };
    revalidatePath("/utang");
    return { ok: true };
  } catch (error) {
    console.error("[utang] gagal menghapus", error);
    return { ok: false, error: "Gagal menghapus catatan. Coba lagi." };
  }
}
