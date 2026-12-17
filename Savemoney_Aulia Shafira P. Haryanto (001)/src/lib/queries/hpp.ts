import "server-only";
import { prisma } from "@/lib/db";
import { computeHpp, marginAtPrice } from "@/lib/hpp/calc";
import { hppDb, type HppIngredientRow, type HppRecipeWithItems } from "@/lib/hpp/store";
import type { HppRecipeInput } from "@/lib/hpp/types";
import { getProducts, type ProductWithStock } from "@/lib/queries/business";

export type HppOverviewRow = {
  product: ProductWithStock;
  /** HPP hasil hitung resep, null bila jumlah produksi belum diisi. */
  hppPerUnit: number | null;
  marginPercent: number;
  hasRecipe: boolean;
  appliedAt: Date | null;
};

export type HppDetail = {
  product: {
    id: string;
    name: string;
    kind: string;
    price: number;
    cost: number;
    unit: string;
  };
  recipe: {
    batchUnits: number;
    packagingCost: number;
    laborCost: number;
    otherCost: number;
    hppPerUnit: number;
    appliedAt: Date | null;
  } | null;
  ingredients: HppIngredientRow[];
  hppPerUnit: number | null;
};

/** Ubah baris database menjadi input fungsi murni. */
export function toRecipeInput(
  recipe: Pick<HppRecipeWithItems, "batchUnits" | "packagingCost" | "laborCost" | "otherCost"> | null,
  items: HppIngredientRow[],
): HppRecipeInput {
  return {
    batchUnits: recipe?.batchUnits ?? 0,
    packagingCost: recipe?.packagingCost ?? 0,
    laborCost: recipe?.laborCost ?? 0,
    otherCost: recipe?.otherCost ?? 0,
    ingredients: items.map((item) => ({
      name: item.name,
      packPrice: item.packPrice,
      packQty: item.packQty,
      packUnit: item.packUnit,
      qtyUsed: item.qtyUsed,
      useUnit: item.useUnit,
    })),
  };
}

/** Daftar produk aktif beserta status HPP-nya. */
export async function getHppOverview(userId: string): Promise<HppOverviewRow[]> {
  const [products, recipes] = await Promise.all([
    getProducts(userId),
    hppDb.hppRecipe.findMany({
      where: { userId },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    }),
  ]);
  const byProduct = new Map(recipes.map((recipe) => [recipe.productId, recipe]));

  return products.map((product) => {
    const recipe = byProduct.get(product.id) ?? null;
    const hpp = recipe ? computeHpp(toRecipeInput(recipe, recipe.items)).hppPerUnit : null;
    return {
      product,
      hppPerUnit: hpp,
      marginPercent: hpp === null ? 0 : marginAtPrice(product.price, hpp),
      hasRecipe: recipe !== null,
      appliedAt: recipe?.appliedAt ?? null,
    };
  });
}

export async function getHppDetail(userId: string, productId: string): Promise<HppDetail | null> {
  const product = await prisma.businessProduct.findFirst({
    where: { id: productId, userId },
    select: { id: true, name: true, kind: true, price: true, cost: true, unit: true },
  });
  if (!product) return null;

  const recipe = await hppDb.hppRecipe.findUnique({
    where: { productId },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  const safeRecipe = recipe && recipe.userId === userId ? recipe : null;
  const ingredients = safeRecipe?.items ?? [];
  const hppPerUnit = safeRecipe ? computeHpp(toRecipeInput(safeRecipe, ingredients)).hppPerUnit : null;

  return {
    product,
    recipe: safeRecipe
      ? {
          batchUnits: safeRecipe.batchUnits,
          packagingCost: safeRecipe.packagingCost,
          laborCost: safeRecipe.laborCost,
          otherCost: safeRecipe.otherCost,
          hppPerUnit: safeRecipe.hppPerUnit,
          appliedAt: safeRecipe.appliedAt,
        }
      : null,
    ingredients,
    hppPerUnit,
  };
}
