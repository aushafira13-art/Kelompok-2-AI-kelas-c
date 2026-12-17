import { z } from "zod";
import { HPP_UNITS } from "./calc";

const trimmed = z.string().trim();
const rupiah = z.coerce
  .number()
  .int("Harus bilangan bulat")
  .min(0, "Tidak boleh negatif")
  .max(1_000_000_000);

const unit = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => (HPP_UNITS as string[]).includes(value), "Satuan tidak dikenal");

export const hppIngredientSchema = z.object({
  name: trimmed.min(1, "Nama bahan wajib diisi").max(60, "Nama bahan terlalu panjang"),
  packPrice: rupiah.default(0),
  packQty: z.coerce.number().positive("Isi kemasan harus lebih dari 0").max(1_000_000),
  packUnit: unit.default("gram"),
  qtyUsed: z.coerce.number().min(0, "Tidak boleh negatif").max(1_000_000),
  useUnit: unit.default("gram"),
});

export const hppRecipeSchema = z.object({
  productId: trimmed.min(1, "Produk tidak dikenal").max(40),
  batchUnits: z.coerce
    .number()
    .int("Jumlah produksi harus bulat")
    .min(0, "Tidak boleh negatif")
    .max(100_000),
  packagingCost: rupiah.default(0),
  laborCost: rupiah.default(0),
  otherCost: rupiah.default(0),
  ingredients: z.array(hppIngredientSchema).max(50, "Maksimal 50 bahan"),
});

export type HppRecipeFormInput = z.infer<typeof hppRecipeSchema>;
