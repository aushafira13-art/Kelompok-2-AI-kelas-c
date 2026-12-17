import { describe, expect, it } from "vitest";
import {
  capPayment,
  changeDue,
  computeDiscount,
  computeSaleTotals,
  paymentStatus,
  quickCashOptions,
  remainingDue,
} from "./money";

describe("diskon", () => {
  it("diskon rupiah dipotong apa adanya", () => {
    expect(computeDiscount(50_000, "rp", 5_000)).toBe(5_000);
  });

  it("diskon persen dibulatkan ke rupiah terdekat", () => {
    expect(computeDiscount(33_333, "percent", 10)).toBe(3_333);
  });

  it("diskon tidak boleh melebihi subtotal", () => {
    expect(computeDiscount(10_000, "rp", 25_000)).toBe(10_000);
    expect(computeDiscount(10_000, "percent", 250)).toBe(10_000);
  });

  it("diskon negatif dianggap nol", () => {
    expect(computeDiscount(10_000, "rp", -5_000)).toBe(0);
  });
});

describe("total penjualan", () => {
  it("menghitung subtotal, HPP, dan laba kotor", () => {
    const result = computeSaleTotals([
      { name: "Kopi", qty: 2, price: 10_000, cost: 4_000 },
      { name: "Roti", qty: 1, price: 15_000, cost: 9_000 },
    ]);
    expect(result.subtotal).toBe(35_000);
    expect(result.costTotal).toBe(17_000);
    expect(result.total).toBe(35_000);
    expect(result.grossProfit).toBe(18_000);
    expect(result.itemCount).toBe(3);
  });

  it("diskon persen mengurangi total dan laba", () => {
    const result = computeSaleTotals(
      [{ name: "Cuci", qty: 5, price: 7_000, cost: 1_000 }],
      { type: "percent", value: 10 },
    );
    expect(result.subtotal).toBe(35_000);
    expect(result.discountAmount).toBe(3_500);
    expect(result.total).toBe(31_500);
    expect(result.grossProfit).toBe(26_500);
  });

  it("qty nol tidak menambah omzet", () => {
    const result = computeSaleTotals([{ name: "Bonus", qty: 0, price: 5_000 }]);
    expect(result.total).toBe(0);
    expect(result.itemCount).toBe(0);
  });
});

describe("status pembayaran dan kembalian", () => {
  it("lunas, DP, dan belum bayar", () => {
    expect(paymentStatus(100_000, 100_000)).toBe("paid");
    expect(paymentStatus(100_000, 120_000)).toBe("paid");
    expect(paymentStatus(100_000, 30_000)).toBe("partial");
    expect(paymentStatus(100_000, 0)).toBe("unpaid");
    expect(paymentStatus(0, 0)).toBe("paid");
  });

  it("sisa tagihan tidak negatif", () => {
    expect(remainingDue(100_000, 40_000)).toBe(60_000);
    expect(remainingDue(100_000, 140_000)).toBe(0);
  });

  it("kembalian tunai", () => {
    expect(changeDue(50_000, 37_500)).toBe(12_500);
    expect(changeDue(20_000, 37_500)).toBe(0);
  });

  it("pilihan uang cepat memuat uang pas dan pecahan di atas total", () => {
    expect(quickCashOptions(37_500)).toEqual([37_500, 40_000, 50_000, 100_000]);
    expect(quickCashOptions(120_000)).toEqual([120_000]);
  });

  it("pembayaran tidak melebihi sisa", () => {
    expect(capPayment(90_000, 50_000)).toBe(50_000);
    expect(capPayment(-1, 50_000)).toBe(0);
  });
});
