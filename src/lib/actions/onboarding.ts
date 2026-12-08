"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { wibMonthRange } from "@/lib/date";
import { fieldErrorsFrom, onboardingSchema } from "@/lib/validation";
import { businessTypeSchema, userModeSchema } from "@/lib/business/validation";

export type OnboardingFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
} | null;

function toNumber(value: FormDataEntryValue | null): number {
  if (typeof value !== "string") return Number.NaN;
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : Number.NaN;
}

const traderSchema = z.object({
  mode: z.literal("pedagang"),
  businessType: businessTypeSchema,
  businessName: z.string().trim().min(1, "Nama usaha wajib diisi").max(80, "Nama usaha terlalu panjang"),
});

const studentSchema = z.object({
  mode: userModeSchema,
  monthlyIncome: onboardingSchema.shape.monthlyIncome,
  incomeDay: onboardingSchema.shape.incomeDay,
});

export async function saveOnboardingAction(
  _prevState: OnboardingFormState,
  formData: FormData,
): Promise<OnboardingFormState> {
  const user = await requireUser();
  const mode = formData.get("mode");

  if (mode === "pedagang") {
    const parsed = traderSchema.safeParse({
      mode,
      businessType: formData.get("businessType"),
      businessName: formData.get("businessName"),
    });
    if (!parsed.success) {
      return { fieldErrors: fieldErrorsFrom(parsed.error) };
    }

    const { businessType, businessName } = parsed.data;
    // D1 tanpa transaksi: update profil lalu upsert usaha. Upsert idempoten,
    // jadi mengirim ulang form menyelesaikan keadaan setengah jadi.
    await prisma.user.update({
      where: { id: user.id },
      data: { mode: "pedagang", businessType, onboardedAt: new Date() },
    });
    await prisma.businessProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, name: businessName },
      update: { name: businessName },
    });

    redirect("/usaha");
  }

  const parsed = studentSchema.safeParse({
    mode: "mahasiswa",
    monthlyIncome: toNumber(formData.get("monthlyIncome")),
    incomeDay: toNumber(formData.get("incomeDay")),
  });

  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const { monthlyIncome, incomeDay } = parsed.data;

  // D1 tanpa transaksi: dua tulisan terpisah, keduanya idempoten saat form
  // dikirim ulang (update profil + pastikan pemasukan "Uang saku" ada).
  await prisma.user.update({
    where: { id: user.id },
    data: { mode: "mahasiswa", monthlyIncome, incomeDay, onboardedAt: new Date() },
  });

  // Catat uang saku bulan ini sebagai pemasukan agar proyeksi punya titik awal.
  const { start } = wibMonthRange(new Date());
  const existing = await prisma.income.findFirst({
    where: { userId: user.id, label: "Uang saku", date: start },
    select: { id: true },
  });
  if (!existing && monthlyIncome > 0) {
    await prisma.income.create({
      data: {
        userId: user.id,
        amount: monthlyIncome,
        label: "Uang saku",
        date: start,
        isRecurring: true,
      },
    });
  }

  redirect("/dashboard");
}
