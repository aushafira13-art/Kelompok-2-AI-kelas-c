import { describe, expect, it } from "vitest";
import {
  batchProfit,
  breakEvenUnits,
  computeHpp,
  convertQty,
  ingredientCost,
  isUnitMismatch,
  marginAtPrice,
  marginScenarios,
  priceForMargin,
} from "./calc";
import { defaultBatchUnits, laundryIngredientPreset } from "./preset";
import type { HppRecipeInput } from "./types";

const baseRecipe = (over: Partial<HppRecipeInput> = {}): HppRecipeInput => ({
  batchUnits: 10,
  packagingCost: 0,
  laborCost: 0,
  otherCost: 0,
  ingredients: [],
  ...over,
});

describe("konversi satuan", () => {
  it("mengonversi satuan sejenis", () => {
    expect(convertQty(200, "gram", "kg")).toBeCloseTo(0.2);
    expect(convertQty(1, "kg", "gram")).toBe(1_000);
    expect(convertQty(250, "ml", "liter")).toBeCloseTo(0.25);
    expect(convertQty(3, "pcs", "pcs")).toBe(3);
  });

  it("menolak satuan yang tidak sepadan", () => {
    expect(convertQty(100, "gram", "ml")).toBeNull();
    expect(convertQty(1, "kg", "liter")).toBeNull();
    expect(convertQty(1, "pcs", "gram")).toBeNull();
    expect(convertQty(1, "tidak-ada", "gram")).toBeNull();
  });
});

describe("biaya bahan", () => {
  it("menghitung harga pak dibagi isi pak", () => {
    expect(
      ingredientCost({ name: "Beras", packPrice: 25_000, packQty: 1_000, packUnit: "gram", qtyUsed: 200 }),
    ).toBe(5_000);
  });

  it("mendukung satuan beli dan satuan pakai berbeda", () => {
    const item = {
      name: "Gula",
      packPrice: 16_000,
      packQty: 1,
      packUnit: "kg",
      qtyUsed: 250,
      useUnit: "gram",
    };
    expect(isUnitMismatch(item)).toBe(false);
    expect(ingredientCost(item)).toBe(4_000);
  });

  it("menandai satuan tidak sepadan dan tidak menghitung biaya", () => {
    const item = {
      name: "Minyak",
      packPrice: 20_000,
      packQty: 1,
      packUnit: "liter",
      qtyUsed: 100,
      useUnit: "gram",
    };
    expect(isUnitMismatch(item)).toBe(true);
    expect(ingredientCost(item)).toBe(0);
  });

  it("aman untuk data kosong atau nol", () => {
    expect(ingredientCost({ name: "X", packPrice: 0, packQty: 1, packUnit: "kg", qtyUsed: 1 })).toBe(0);
    expect(ingredientCost({ name: "X", packPrice: 10_000, packQty: 0, packUnit: "kg", qtyUsed: 1 })).toBe(0);
    expect(ingredientCost({ name: "X", packPrice: 10_000, packQty: 1, packUnit: "kg", qtyUsed: 0 })).toBe(0);
  });
});

describe("HPP per unit", () => {
  it("menjumlahkan bahan, kemasan, tenaga, dan biaya lain", () => {
    const recipe = baseRecipe({
      batchUnits: 10,
      packagingCost: 5_000,
      laborCost: 15_000,
      otherCost: 2_000,
      ingredients: [
        { name: "Tepung", packPrice: 12_000, packQty: 1_000, packUnit: "gram", qtyUsed: 500 },
        { name: "Telur", packPrice: 28_000, packQty: 1, packUnit: "kg", qtyUsed: 500, useUnit: "gram" },
      ],
    });
    const result = computeHpp(recipe);
    expect(result.materialCost).toBe(6_000 + 14_000);
    expect(result.batchCost).toBe(42_000);
    expect(result.hppPerUnit).toBe(4_200);
  });

  it("jumlah produksi 0 tidak menghasilkan HPP, bukan Infinity", () => {
    const result = computeHpp(baseRecipe({ batchUnits: 0, laborCost: 10_000 }));
    expect(result.batchCost).toBe(10_000);
    expect(result.hppPerUnit).toBeNull();
  });

  it("membulatkan rupiah ke angka terdekat", () => {
    const result = computeHpp(baseRecipe({ batchUnits: 3, ingredients: [] }));
    expect(computeHpp(baseRecipe({ batchUnits: 3, otherCost: 10_000 })).hppPerUnit).toBe(3_333);
    expect(result.hppPerUnit).toBe(0);
    expect(computeHpp(baseRecipe({ batchUnits: 3, otherCost: 10_001 })).hppPerUnit).toBe(3_334);
  });
});

describe("skenario margin", () => {
  it("menghitung harga jual untuk margin 20/30/50%", () => {
    const hpp = 10_000;
    expect(priceForMargin(hpp, 20)).toBe(12_500);
    expect(priceForMargin(hpp, 30)).toBe(14_286);
    expect(priceForMargin(hpp, 50)).toBe(20_000);
    expect(marginScenarios(hpp).map((row) => row.percent)).toEqual([20, 30, 50]);
    expect(marginScenarios(hpp)[2]).toEqual({ percent: 50, price: 20_000, profit: 10_000 });
  });

  it("menghitung margin aktual dari harga yang dipakai", () => {
    expect(marginAtPrice(15_000, 10_000)).toBe(33.3);
    expect(marginAtPrice(10_000, 10_000)).toBe(0);
    expect(marginAtPrice(0, 10_000)).toBe(0);
    expect(marginAtPrice(8_000, 10_000)).toBe(-25);
  });

  it("tidak membagi nol pada HPP kosong atau margin 100%", () => {
    expect(priceForMargin(0, 30)).toBe(0);
    expect(priceForMargin(10_000, 100)).toBe(10_000);
  });
});

describe("BEP dan laba batch", () => {
  it("BEP dalam unit dibulatkan ke atas", () => {
    expect(breakEvenUnits(100_000, 5_000)).toBe(20);
    expect(breakEvenUnits(100_000, 3_000)).toBe(34);
    expect(breakEvenUnits(100_000, 0)).toBeNull();
  });

  it("laba satu batch penuh", () => {
    const recipe = baseRecipe({ batchUnits: 12, laborCost: 20_000, packagingCost: 4_000 });
    const profit = batchProfit(recipe, 8_000);
    expect(profit.revenue).toBe(96_000);
    expect(profit.cost).toBe(24_000);
    expect(profit.profit).toBe(72_000);
    expect(profit.marginPercent).toBe(75);
  });

  it("batch dengan jumlah produksi 0 hanya menanggung biaya", () => {
    const profit = batchProfit(baseRecipe({ batchUnits: 0, laborCost: 15_000 }), 5_000);
    expect(profit.revenue).toBe(0);
    expect(profit.profit).toBe(-15_000);
  });
});

describe("preset laundry", () => {
  it("menyiapkan deterjen, listrik, dan air dengan satuan berbeda", () => {
    const items = laundryIngredientPreset();
    expect(items.map((item) => item.name)).toEqual(["Deterjen", "Listrik", "Air"]);
    expect(items.every((item) => isUnitMismatch(item) === false)).toBe(true);
  });

  it("HPP per kg laundry dari harga contoh", () => {
    const items = laundryIngredientPreset().map((item) => {
      if (item.name === "Deterjen") return { ...item, packPrice: 20_000 }; // Rp20.000/kg
      if (item.name === "Listrik") return { ...item, packPrice: 1_500 }; // Rp1.500/kWh
      return { ...item, packPrice: 5_000 }; // Rp5.000/m3 air
    });
    const result = computeHpp({ batchUnits: 1, laborCost: 3_000, ingredients: items });
    expect(result.materialCost).toBe(600 + 1_200 + 200);
    expect(result.batchCost).toBe(5_000);
    expect(result.hppPerUnit).toBe(5_000);
  });

  it("saran jumlah produksi mengikuti jenis usaha", () => {
    expect(defaultBatchUnits("laundry")).toBe(10);
    expect(defaultBatchUnits("makanan")).toBe(10);
    expect(defaultBatchUnits("warung")).toBe(1);
    expect(defaultBatchUnits(null)).toBe(1);
  });
});
