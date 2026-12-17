"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { slugifyCategoryName } from "@/lib/categories";
import { monthKey, wibMonthRange } from "@/lib/date";
import { budgetAmountSchema, categorySchema, fieldErrorsFrom, onboardingSchema } from "@/lib/validation";
import { planBudgetWrites, shouldCreateAllowance, shouldUpdateAllowance } from "@/lib/actions/idempotent";

export type SettingsFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: boolean;
} | null;

export type CategoryFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: boolean;
} | null;

export type BudgetFormState = {
  error?: string;
  saved?: boolean;
} | null;

function toNumber(value: FormDataEntryValue | null): number {
  if (typeof value !== "string") return Number.NaN;
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : Number.NaN;
}

export async function updateAllowanceAction(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const user = await requireOnboardedUser();

  const parsed = onboardingSchema.safeParse({
    monthlyIncome: toNumber(formData.get("monthlyIncome")),
    incomeDay: toNumber(formData.get("incomeDay")),
  });

  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const { monthlyIncome, incomeDay } = parsed.data;

  // D1 tanpa transaksi: profil dulu, lalu pemasukan "Uang saku". Keduanya
  // idempoten, jadi mengirim ulang form menyelesaikan keadaan setengah jadi.
  await prisma.user.update({
    where: { id: user.id },
    data: { monthlyIncome, incomeDay },
  });

  // Jaga agar pemasukan "Uang saku" bulan ini mengikuti angka terbaru.
  const { start } = wibMonthRange(new Date());
  const existing = await prisma.income.findFirst({
    where: { userId: user.id, label: "Uang saku", date: start },
    select: { id: true, amount: true },
  });

  if (existing) {
    if (shouldUpdateAllowance(existing.amount, monthlyIncome)) {
      await prisma.income.update({ where: { id: existing.id }, data: { amount: monthlyIncome } });
    }
  } else if (shouldCreateAllowance(null, monthlyIncome)) {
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

  revalidatePath("/dashboard");
  revalidatePath("/pengaturan");
  return { saved: true };
}

/** Cari slug unik dalam lingkup satu pengguna ("jajan", "jajan-2", ...). */
async function uniqueCategorySlug(userId: string, name: string): Promise<string> {
  const base = slugifyCategoryName(name);
  const taken = await prisma.category.findMany({
    where: { userId, slug: { startsWith: base } },
    select: { slug: true },
  });
  const used = new Set(taken.map((row) => row.slug));
  if (!used.has(base)) return base;

  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export async function createCategoryAction(
  _prevState: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const user = await requireOnboardedUser();

  const parsed = categorySchema.safeParse({
    name: String(formData.get("name") ?? ""),
    icon: String(formData.get("icon") ?? ""),
    color: String(formData.get("color") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const slug = await uniqueCategorySlug(user.id, parsed.data.name);
  const last = await prisma.category.findFirst({
    where: { userId: user.id },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  await prisma.category.create({
    data: {
      userId: user.id,
      slug,
      name: parsed.data.name,
      icon: parsed.data.icon,
      color: parsed.data.color,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });

  revalidatePath("/pengaturan");
  revalidatePath("/transactions");
  revalidatePath("/transactions/new");
  return { saved: true };
}

export async function updateCategoryAction(
  _prevState: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const user = await requireOnboardedUser();
  const id = String(formData.get("id") ?? "");

  const parsed = categorySchema.safeParse({
    name: String(formData.get("name") ?? ""),
    icon: String(formData.get("icon") ?? ""),
    color: String(formData.get("color") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const result = await prisma.category.updateMany({
    where: { id, userId: user.id },
    data: { name: parsed.data.name, icon: parsed.data.icon, color: parsed.data.color },
  });

  if (result.count === 0) {
    return { error: "Kategori tidak ditemukan atau bukan milikmu." };
  }

  revalidatePath("/pengaturan");
  revalidatePath("/transactions");
  return { saved: true };
}

/**
 * Sembunyikan / tampilkan kategori. Kategori default tidak dihapus agar
 * transaksi lama tetap punya label.
 */
export async function toggleCategoryAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  const id = String(formData.get("id") ?? "");
  const archived = String(formData.get("archived") ?? "") === "true";

  await prisma.category.updateMany({
    where: { id, userId: user.id },
    data: { isArchived: archived },
  });

  revalidatePath("/pengaturan");
  revalidatePath("/transactions");
  revalidatePath("/transactions/new");
}

/**
 * Simpan anggaran per kategori untuk bulan berjalan.
 * Kosong / 0 menghapus anggaran, jadi fitur ini tetap opsional.
 */
export async function saveBudgetsAction(
  _prevState: BudgetFormState,
  formData: FormData,
): Promise<BudgetFormState> {
  const user = await requireOnboardedUser();
  const period = monthKey(new Date());

  const categories = await prisma.category.findMany({
    where: { userId: user.id, isArchived: false },
    select: { id: true, name: true },
  });
  const known = new Map(categories.map((category) => [category.id, category.name]));

  const entries: { categoryId: string; amount: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("budget_")) continue;
    const categoryId = key.slice("budget_".length);
    if (!known.has(categoryId)) continue;

    const parsed = budgetAmountSchema.safeParse(value);
    if (!parsed.success) {
      return { error: `Anggaran ${known.get(categoryId)} belum valid. Isi angka rupiah atau kosongkan.` };
    }
    entries.push({ categoryId, amount: parsed.data });
  }

  if (entries.length === 0) {
    return { error: "Tidak ada anggaran yang dikirim." };
  }

  const plan = planBudgetWrites(entries);

  // D1 tanpa transaksi: tulis/ubah anggaran dulu, hapus yang dikosongkan
  // sesudahnya. Kalau proses terhenti, anggaran lama masih utuh dan kirim ulang
  // form menyelesaikannya (lihat `lib/actions/idempotent.ts`).
  for (const entry of plan.upserts) {
    await prisma.budget.upsert({
      where: {
        userId_categoryId_period: {
          userId: user.id,
          categoryId: entry.categoryId,
          period,
        },
      },
      create: {
        userId: user.id,
        categoryId: entry.categoryId,
        period,
        amount: entry.amount,
      },
      update: { amount: entry.amount },
    });
  }

  if (plan.deletes.length > 0) {
    await prisma.budget.deleteMany({
      where: { userId: user.id, period, categoryId: { in: plan.deletes } },
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/pengaturan");
  return { saved: true };
}
