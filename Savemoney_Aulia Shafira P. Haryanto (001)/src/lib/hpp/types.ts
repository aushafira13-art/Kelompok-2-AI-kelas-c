/**
 * Tipe kalkulator HPP. Semua nominal rupiah bulat (Int), jumlah bahan boleh
 * pecahan karena satuannya gram/ml/kwh. Tidak ada Prisma di sini supaya bisa
 * diuji sebagai fungsi murni.
 */

export type HppUnit = "gram" | "kg" | "ml" | "liter" | "pcs" | "butir" | "sachet" | "kwh";

export type HppIngredientInput = {
  name: string;
  /** Harga beli satu kemasan. */
  packPrice: number;
  /** Isi satu kemasan dalam `packUnit`. */
  packQty: number;
  packUnit: string;
  /** Jumlah terpakai per batch dalam `useUnit`. */
  qtyUsed: number;
  /** Default: sama dengan `packUnit`. */
  useUnit?: string;
};

export type HppRecipeInput = {
  /** Unit jadi per batch. 0/negatif = belum valid. */
  batchUnits: number;
  packagingCost?: number;
  laborCost?: number;
  otherCost?: number;
  ingredients: HppIngredientInput[];
};

export type HppBreakdown = {
  materialCost: number;
  packagingCost: number;
  laborCost: number;
  otherCost: number;
  /** Total biaya satu batch produksi. */
  batchCost: number;
  batchUnits: number;
  /** null bila jumlah produksi 0 (tidak bisa dibagi). */
  hppPerUnit: number | null;
};

export type MarginScenario = {
  percent: number;
  /** Harga jual per unit agar margin = `percent` dari harga jual. */
  price: number;
  /** Laba per unit pada harga itu. */
  profit: number;
};

export type BatchProfit = {
  revenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
};
