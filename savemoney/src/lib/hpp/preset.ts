import type { HppIngredientInput } from "./types";

/**
 * Bahan awal kalkulator HPP laundry per kg. Harga sengaja 0 supaya pengguna
 * mengisi harga beli sendiri; jumlah pakai adalah perkiraan umum per kg cucian.
 */
export function laundryIngredientPreset(): HppIngredientInput[] {
  return [
    { name: "Deterjen", packPrice: 0, packQty: 1_000, packUnit: "gram", qtyUsed: 30, useUnit: "gram" },
    { name: "Listrik", packPrice: 0, packQty: 1, packUnit: "kwh", qtyUsed: 0.8, useUnit: "kwh" },
    { name: "Air", packPrice: 0, packQty: 1_000, packUnit: "liter", qtyUsed: 40, useUnit: "liter" },
  ];
}

/** Saran jumlah produksi per batch untuk template tertentu. */
export function defaultBatchUnits(businessType: string | null | undefined): number {
  if (businessType === "laundry") return 10; // 10 kg per batch
  if (businessType === "makanan") return 10; // 10 porsi per batch
  return 1;
}
