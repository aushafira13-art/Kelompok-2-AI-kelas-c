import "server-only";
import { prisma } from "@/lib/db";

/**
 * Jembatan tipis ke tabel HPP. Model `HppRecipe`/`HppIngredient` baru ada di
 * schema, dan `prisma generate` belum dijalankan (menunggu migrasi), jadi
 * delegasinya diketik manual di sini. Setelah `prisma generate`, tipe ini bisa
 * diganti dengan `prisma.hppRecipe` + `Prisma.HppRecipe`.
 */

export type HppIngredientRow = {
  id: string;
  recipeId: string;
  name: string;
  packPrice: number;
  packQty: number;
  packUnit: string;
  qtyUsed: number;
  useUnit: string;
  sortOrder: number;
};

export type HppRecipeRow = {
  id: string;
  userId: string;
  productId: string;
  batchUnits: number;
  packagingCost: number;
  laborCost: number;
  otherCost: number;
  hppPerUnit: number;
  appliedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type HppRecipeWithItems = HppRecipeRow & { items: HppIngredientRow[] };

type Args = Record<string, unknown>;

type HppRecipeDelegate = {
  findUnique(args: Args): Promise<HppRecipeWithItems | null>;
  findMany(args: Args): Promise<HppRecipeWithItems[]>;
  upsert(args: Args): Promise<HppRecipeRow>;
  update(args: Args): Promise<HppRecipeRow>;
  delete(args: Args): Promise<unknown>;
};

type HppIngredientDelegate = {
  deleteMany(args: Args): Promise<{ count: number }>;
  createMany(args: Args): Promise<{ count: number }>;
};

export const hppDb = prisma as unknown as {
  hppRecipe: HppRecipeDelegate;
  hppIngredient: HppIngredientDelegate;
};
