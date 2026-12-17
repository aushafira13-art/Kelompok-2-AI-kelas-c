import "server-only";
import { prisma } from "@/lib/db";
import { normalizeMerchantKey } from "@/lib/ai/draft";

export type MerchantRuleMatch = {
  categoryId: string;
  merchantLabel: string;
};

/** Cari aturan merchant milik pengguna. Dipanggil SEBELUM AI. */
export async function findMerchantRule(
  userId: string,
  merchantKey: string | null,
): Promise<MerchantRuleMatch | null> {
  if (!merchantKey) return null;
  const rule = await prisma.merchantRule.findUnique({
    where: { userId_merchantKey: { userId, merchantKey } },
    select: { categoryId: true, merchantLabel: true, category: { select: { isArchived: true } } },
  });
  if (!rule || rule.category.isArchived) return null;
  return { categoryId: rule.categoryId, merchantLabel: rule.merchantLabel };
}

/**
 * Simpan koreksi pengguna: merchant ini ke depan memakai kategori tersebut.
 * Hanya mencatat bila kategori benar milik pengguna dan nama merchant layak.
 */
export async function learnMerchantRule(input: {
  userId: string;
  merchant: string | null;
  categoryId: string | null;
}): Promise<boolean> {
  const merchantKey = normalizeMerchantKey(input.merchant);
  if (!merchantKey || !input.categoryId) return false;

  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, userId: input.userId },
    select: { id: true },
  });
  if (!category) return false;

  const merchantLabel = (input.merchant ?? "").trim().slice(0, 80);

  await prisma.merchantRule.upsert({
    where: { userId_merchantKey: { userId: input.userId, merchantKey } },
    create: {
      userId: input.userId,
      merchantKey,
      merchantLabel,
      categoryId: category.id,
    },
    update: {
      merchantLabel,
      categoryId: category.id,
      hitCount: { increment: 1 },
    },
  });

  return true;
}

export async function deleteMerchantRule(userId: string, id: string): Promise<boolean> {
  const result = await prisma.merchantRule.deleteMany({ where: { id, userId } });
  return result.count > 0;
}

export async function listMerchantRules(userId: string) {
  return prisma.merchantRule.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: {
      id: true,
      merchantLabel: true,
      merchantKey: true,
      category: { select: { id: true, name: true, icon: true } },
    },
  });
}
