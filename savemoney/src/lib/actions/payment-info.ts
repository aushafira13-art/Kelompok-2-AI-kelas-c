"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { paymentInfoSchema } from "@/lib/splitbill/validation";
import { fieldErrorsFrom } from "@/lib/validation";

export type PaymentInfoFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: boolean;
} | null;

/** Simpan rekening/e-wallet untuk info pembayaran di tagihan. */
export async function updatePaymentInfoAction(
  _prevState: PaymentInfoFormState,
  formData: FormData,
): Promise<PaymentInfoFormState> {
  const user = await requireOnboardedUser();

  const parsed = paymentInfoSchema.safeParse({
    bankName: String(formData.get("bankName") ?? ""),
    accountNumber: String(formData.get("accountNumber") ?? ""),
    accountHolder: String(formData.get("accountHolder") ?? ""),
    ewalletName: String(formData.get("ewalletName") ?? ""),
    ewalletNumber: String(formData.get("ewalletNumber") ?? ""),
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const filled = Object.values(parsed.data).some((value) => value !== null);
  const raw = filled ? JSON.stringify(parsed.data) : null;

  try {
    await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id, paymentInfo: raw },
      update: { paymentInfo: raw },
    });
  } catch (error) {
    console.error("[pengaturan] gagal menyimpan info pembayaran", error);
    return { error: "Gagal menyimpan info pembayaran. Coba lagi." };
  }

  revalidatePath("/pengaturan");
  revalidatePath("/split-bill");
  return { saved: true };
}
