"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { fieldErrorsFrom } from "@/lib/validation";
import { computeHpp } from "@/lib/hpp/calc";
import { hppDb } from "@/lib/hpp/store";
import { hppRecipeSchema } from "@/lib/hpp/validation";
import { formatRupiah } from "@/lib/utils";
import { isPro, PRO_FEATURES, proFeatureMessage } from "@/lib/subscription/access";
import type { BusinessActionResult } from "@/lib/actions/business";

function revalidateHpp(productId?: string) {
  revalidatePath("/usaha/hpp");
  if (productId) revalidatePath(`/usaha/hpp/${productId}`);
  revalidatePath("/usaha/produk");
  revalidatePath("/usaha/kasir");
  revalidatePath("/usaha");
}

/** Baca daftar bahan dari field tersembunyi berisi JSON. */
function parseItems(formData: FormData): unknown[] {
  const raw = String(formData.get("items") ?? "").trim();
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Simpan resep HPP sebuah produk. Mengganti bahan lama dengan bahan baru. */
export async function saveHppRecipeAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  if (!(await isPro(user))) {
    return { ok: false, error: proFeatureMessage(PRO_FEATURES.hpp) ?? "HPP termasuk fitur Pro." };
  }
  const apply = String(formData.get("apply") ?? "") === "1";
  const parsed = hppRecipeSchema.safeParse({
    productId: formData.get("productId"),
    batchUnits: formData.get("batchUnits"),
    packagingCost: formData.get("packagingCost") || 0,
    laborCost: formData.get("laborCost") || 0,
    otherCost: formData.get("otherCost") || 0,
    ingredients: parseItems(formData),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const data = parsed.data;
  const product = await prisma.businessProduct.findFirst({
    where: { id: data.productId, userId: user.id },
    select: { id: true, name: true, unit: true },
  });
  if (!product) return { ok: false, error: "Produk tidak ditemukan." };

  // Tanpa $transaction (aturan D1): baca bahan lama, tulis bahan baru, baru
  // hapus yang lama. Kalau penulisan gagal, resep lama tetap utuh.
  const previous = await hppDb.hppRecipe.findUnique({
    where: { productId: product.id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  const oldIds = (previous?.items ?? []).map((item) => item.id);

  const hppPerUnit = computeHpp(data).hppPerUnit;
  if (apply && hppPerUnit === null) {
    return { ok: false, error: "Jumlah produksi masih 0, HPP per unit belum bisa dihitung." };
  }
  if (apply && hppPerUnit === 0) {
    return { ok: false, error: "Biaya resep masih nol. Isi harga bahan atau biaya batch dulu." };
  }

  const recipe = await hppDb.hppRecipe.upsert({
    where: { productId: product.id },
    create: {
      userId: user.id,
      productId: product.id,
      batchUnits: data.batchUnits,
      packagingCost: data.packagingCost,
      laborCost: data.laborCost,
      otherCost: data.otherCost,
      hppPerUnit: hppPerUnit ?? 0,
      appliedAt: apply ? new Date() : null,
    },
    update: {
      batchUnits: data.batchUnits,
      packagingCost: data.packagingCost,
      laborCost: data.laborCost,
      otherCost: data.otherCost,
      hppPerUnit: hppPerUnit ?? 0,
      ...(apply ? { appliedAt: new Date() } : {}),
    },
  });

  if (data.ingredients.length > 0) {
    await hppDb.hppIngredient.createMany({
      data: data.ingredients.map((item, index) => ({
        recipeId: recipe.id,
        name: item.name,
        packPrice: item.packPrice,
        packQty: item.packQty,
        packUnit: item.packUnit,
        qtyUsed: item.qtyUsed,
        useUnit: item.useUnit,
        sortOrder: index,
      })),
    });
  }
  if (oldIds.length > 0) {
    await hppDb.hppIngredient.deleteMany({ where: { id: { in: oldIds } } });
  }

  if (apply && hppPerUnit !== null) {
    await prisma.businessProduct.update({ where: { id: product.id }, data: { cost: hppPerUnit } });
  }

  revalidateHpp(product.id);

  if (apply && hppPerUnit !== null) {
    return {
      ok: true,
      message: `Resep tersimpan. HPP ${product.name} sekarang ${formatRupiah(hppPerUnit)} per ${product.unit}. Penjualan yang sudah tercatat tetap memakai HPP saat itu.`,
    };
  }
  return {
    ok: true,
    message:
      hppPerUnit === null
        ? `Resep ${product.name} tersimpan. Isi jumlah produksi supaya HPP bisa dihitung.`
        : `Resep ${product.name} tersimpan. HPP ${formatRupiah(hppPerUnit)} per ${product.unit}.`,
  };
}

/** Hapus resep. HPP produk yang sudah terpakai tidak diubah. */
export async function deleteHppRecipeAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const productId = String(formData.get("productId") ?? "").trim();
  if (!productId) return { ok: false, error: "Produk tidak dikenal." };

  const recipe = await hppDb.hppRecipe.findUnique({
    where: { productId },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  if (!recipe || recipe.userId !== user.id) return { ok: false, error: "Resep tidak ditemukan." };

  await hppDb.hppRecipe.delete({ where: { productId } });

  revalidateHpp(productId);
  return { ok: true, message: "Resep dihapus. HPP produk yang sudah tersimpan tidak berubah." };
}
