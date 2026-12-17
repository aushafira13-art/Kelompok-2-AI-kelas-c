"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { fromDateInputValue, startOfWIBDay } from "@/lib/date";
import { fieldErrorsFrom, transactionInputSchema } from "@/lib/validation";
import { learnMerchantRule } from "@/lib/ai/merchant-rules";

export type TransactionFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
} | null;

export type ActionResult = { ok: boolean; error?: string };

function readForm(formData: FormData) {
  return {
    amount: String(formData.get("amount") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    date: String(formData.get("date") ?? ""),
    merchant: String(formData.get("merchant") ?? ""),
    note: String(formData.get("note") ?? ""),
    type: String(formData.get("type") ?? "personal"),
    source: String(formData.get("source") ?? "manual"),
    rawInput: String(formData.get("rawInput") ?? ""),
    aiSuggestedCategoryId: String(formData.get("aiSuggestedCategoryId") ?? ""),
  };
}

/**
 * Kalau pengguna mengganti kategori yang disarankan AI, simpan sebagai aturan
 * merchant miliknya supaya tebakan berikutnya langsung benar.
 */
async function rememberCategoryCorrection(
  userId: string,
  input: { merchant: string | null; categoryId: string | null; aiSuggestedCategoryId: string },
) {
  const suggested = input.aiSuggestedCategoryId.trim();
  if (!suggested || !input.merchant || !input.categoryId) return;
  if (suggested === input.categoryId) return;

  try {
    await learnMerchantRule({ userId, merchant: input.merchant, categoryId: input.categoryId });
  } catch {
    // Aturan merchant bersifat opsional; jangan gagalkan pencatatan transaksi.
  }
}

/**
 * Pastikan kategori benar milik pengguna. Mengembalikan id yang valid,
 * null bila kosong, atau "invalid" bila id ada tapi bukan miliknya.
 */
async function resolveOwnedCategory(
  userId: string,
  categoryId: string | null,
): Promise<string | null | "invalid"> {
  if (!categoryId) return null;
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  return category ? category.id : "invalid";
}

function revalidateTransactionViews() {
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
}

export async function createTransactionAction(
  _prevState: TransactionFormState,
  formData: FormData,
): Promise<TransactionFormState> {
  const user = await requireOnboardedUser();

  const parsed = transactionInputSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const categoryId = await resolveOwnedCategory(user.id, parsed.data.categoryId);
  if (categoryId === "invalid") {
    return { fieldErrors: { categoryId: "Kategori tidak ditemukan" } };
  }

  await prisma.transaction.create({
    data: {
      userId: user.id,
      categoryId,
      amount: parsed.data.amount,
      type: parsed.data.type,
      source: parsed.data.source,
      date: fromDateInputValue(parsed.data.date),
      merchant: parsed.data.merchant,
      note: parsed.data.note,
      rawInput: parsed.data.rawInput,
    },
  });

  await rememberCategoryCorrection(user.id, {
    merchant: parsed.data.merchant,
    categoryId,
    aiSuggestedCategoryId: parsed.data.aiSuggestedCategoryId,
  });

  revalidateTransactionViews();
  redirect("/transactions?status=created");
}

export async function updateTransactionAction(
  _prevState: TransactionFormState,
  formData: FormData,
): Promise<TransactionFormState> {
  const user = await requireOnboardedUser();
  const id = String(formData.get("id") ?? "");

  const parsed = transactionInputSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const existing = await prisma.transaction.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!existing) {
    return { error: "Transaksi tidak ditemukan atau bukan milikmu." };
  }

  const categoryId = await resolveOwnedCategory(user.id, parsed.data.categoryId);
  if (categoryId === "invalid") {
    return { fieldErrors: { categoryId: "Kategori tidak ditemukan" } };
  }

  await prisma.transaction.update({
    where: { id: existing.id },
    data: {
      categoryId,
      amount: parsed.data.amount,
      type: parsed.data.type,
      date: fromDateInputValue(parsed.data.date),
      merchant: parsed.data.merchant,
      note: parsed.data.note,
      rawInput: parsed.data.rawInput,
    },
  });

  revalidateTransactionViews();
  redirect("/transactions?status=updated");
}

export async function deleteTransactionAction(id: string): Promise<ActionResult> {
  const user = await requireOnboardedUser();

  const result = await prisma.transaction.deleteMany({
    where: { id, userId: user.id },
  });

  if (result.count === 0) {
    return { ok: false, error: "Transaksi tidak ditemukan atau sudah dihapus." };
  }

  revalidateTransactionViews();
  return { ok: true };
}

/** Tombol cepat "pengeluaran kecil" di beranda: sekali ketuk, langsung tercatat. */
export async function quickAddExpenseAction(amount: number): Promise<ActionResult> {
  const user = await requireOnboardedUser();

  if (!Number.isInteger(amount) || amount < 1 || amount > 1_000_000) {
    return { ok: false, error: "Nominal tidak valid." };
  }

  await prisma.transaction.create({
    data: {
      userId: user.id,
      amount,
      type: "personal",
      source: "quick",
      date: startOfWIBDay(new Date()),
      note: "Catat cepat",
    },
  });

  revalidateTransactionViews();
  return { ok: true };
}
