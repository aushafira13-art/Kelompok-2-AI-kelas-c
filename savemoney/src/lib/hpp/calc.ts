import type {
  BatchProfit,
  HppBreakdown,
  HppIngredientInput,
  HppRecipeInput,
  HppUnit,
  MarginScenario,
} from "./types";

/** Satuan yang dikenal + keluarga konversinya. */
const UNIT_TABLE: Record<HppUnit, { family: string; factor: number }> = {
  gram: { family: "massa", factor: 1 },
  kg: { family: "massa", factor: 1_000 },
  ml: { family: "volume", factor: 1 },
  liter: { family: "volume", factor: 1_000 },
  pcs: { family: "pcs", factor: 1 },
  butir: { family: "butir", factor: 1 },
  sachet: { family: "sachet", factor: 1 },
  kwh: { family: "kwh", factor: 1 },
};

export const HPP_UNITS: HppUnit[] = ["gram", "kg", "ml", "liter", "pcs", "butir", "sachet", "kwh"];

export const MARGIN_PERCENTS = [20, 30, 50];

function normalizeUnit(unit: string | null | undefined): string {
  return (unit ?? "").trim().toLowerCase();
}

/**
 * Konversi jumlah antar satuan sejenis (gram↔kg, ml↔liter).
 * Mengembalikan null bila satuannya tidak sepadan (mis. gram ke ml).
 */
export function convertQty(value: number, from: string, to: string): number | null {
  const source = normalizeUnit(from);
  const target = normalizeUnit(to);
  if (source === target) return value;
  const a = UNIT_TABLE[source as HppUnit];
  const b = UNIT_TABLE[target as HppUnit];
  if (!a || !b || a.family !== b.family) return null;
  return (value * a.factor) / b.factor;
}

/** True bila satuan pakai tidak bisa dikonversi ke satuan kemasan. */
export function isUnitMismatch(item: HppIngredientInput): boolean {
  const useUnit = item.useUnit ?? item.packUnit;
  return convertQty(item.qtyUsed, useUnit, item.packUnit) === null;
}

/**
 * Biaya satu bahan per batch, dibulatkan ke rupiah per bahan supaya angka di
 * layar dan di laporan tidak selisih. Data tidak valid menghasilkan 0.
 */
export function ingredientCost(item: HppIngredientInput): number {
  if (!Number.isFinite(item.packPrice) || item.packPrice <= 0) return 0;
  if (!Number.isFinite(item.packQty) || item.packQty <= 0) return 0;
  if (!Number.isFinite(item.qtyUsed) || item.qtyUsed <= 0) return 0;
  const used = convertQty(item.qtyUsed, item.useUnit ?? item.packUnit, item.packUnit);
  if (used === null || used <= 0) return 0;
  return Math.round((item.packPrice * used) / item.packQty);
}

function safeInt(value: number | undefined): number {
  if (!Number.isFinite(value ?? 0) || (value ?? 0) < 0) return 0;
  return Math.round(value ?? 0);
}

/** Rincian biaya batch dan HPP per unit. */
export function computeHpp(recipe: HppRecipeInput): HppBreakdown {
  const materialCost = recipe.ingredients.reduce((sum, item) => sum + ingredientCost(item), 0);
  const packagingCost = safeInt(recipe.packagingCost);
  const laborCost = safeInt(recipe.laborCost);
  const otherCost = safeInt(recipe.otherCost);
  const batchCost = materialCost + packagingCost + laborCost + otherCost;
  const batchUnits = Number.isFinite(recipe.batchUnits) ? Math.floor(recipe.batchUnits) : 0;
  const hppPerUnit = batchUnits > 0 ? Math.round(batchCost / batchUnits) : null;

  return { materialCost, packagingCost, laborCost, otherCost, batchCost, batchUnits, hppPerUnit };
}

/**
 * Harga jual agar margin (laba / harga jual) sebesar `percent`.
 * Margin 100% tidak mungkin; di luar 0–99 dikembalikan ke HPP apa adanya.
 */
export function priceForMargin(hpp: number, percent: number): number {
  if (!Number.isFinite(hpp) || hpp <= 0) return 0;
  if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) return Math.round(hpp);
  return Math.round(hpp / (1 - percent / 100));
}

/** Margin aktual pada harga jual tertentu, dalam persen satu desimal. */
export function marginAtPrice(price: number, hpp: number): number {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(hpp)) return 0;
  return Math.round(((price - hpp) / price) * 1_000) / 10;
}

/** Skenario harga jual untuk beberapa persen margin sekaligus. */
export function marginScenarios(hpp: number, percents: number[] = MARGIN_PERCENTS): MarginScenario[] {
  return percents.map((percent) => {
    const price = priceForMargin(hpp, percent);
    return { percent, price, profit: Math.max(0, price - Math.round(hpp)) };
  });
}

/**
 * BEP dalam unit: berapa unit yang harus terjual (pada harga `price`) agar
 * menutup seluruh biaya batch. null bila harga belum diisi.
 */
export function breakEvenUnits(batchCost: number, price: number): number | null {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(batchCost) || batchCost < 0) return null;
  return Math.ceil(batchCost / price);
}

/** Laba satu batch penuh bila semua unit terjual pada harga `price`. */
export function batchProfit(recipe: HppRecipeInput, price: number): BatchProfit {
  const { batchCost, batchUnits } = computeHpp(recipe);
  const safePrice = Number.isFinite(price) && price > 0 ? Math.round(price) : 0;
  const revenue = safePrice * Math.max(0, batchUnits);
  const profit = revenue - batchCost;
  return {
    revenue,
    cost: batchCost,
    profit,
    marginPercent: revenue > 0 ? Math.round((profit / revenue) * 1_000) / 10 : 0,
  };
}
