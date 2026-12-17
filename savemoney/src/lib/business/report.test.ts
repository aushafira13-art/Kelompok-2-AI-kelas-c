import { describe, expect, it } from "vitest";
import { dailyRevenue, periodRange, startOfWIBWeek, wibDayKey } from "./range";
import { cashCloseSummary, rankCustomers, rankProducts, summarizeSales } from "./report";
import type { SaleLike } from "./types";

const sale = (over: Partial<SaleLike>): SaleLike => ({
  id: over.id ?? "s1",
  date: new Date("2026-12-04T03:00:00.000Z"),
  status: "paid",
  total: 100_000,
  costTotal: 60_000,
  paidAmount: 100_000,
  items: [{ name: "Kopi", qty: 2, price: 50_000, cost: 30_000, total: 100_000 }],
  ...over,
});

describe("rentang WIB", () => {
  it("awal minggu adalah Senin", () => {
    // 4 Des 2026 = Jumat
    const start = startOfWIBWeek(new Date("2026-12-04T03:00:00.000Z"));
    expect(wibDayKey(start)).toBe("2026-11-30");
  });

  it("hari dimulai pukul 00:00 WIB", () => {
    const range = periodRange("day", new Date("2026-12-04T03:00:00.000Z"));
    expect(range.start.toISOString()).toBe("2026-12-03T17:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-04T16:59:59.999Z");
  });

  it("rentang bulan memuat akhir bulan", () => {
    const range = periodRange("month", new Date("2026-12-15T03:00:00.000Z"));
    expect(wibDayKey(range.start)).toBe("2026-12-01");
    expect(wibDayKey(range.end)).toBe("2026-12-31");
  });

  it("rentang kustom yang terbalik tetap valid", () => {
    const range = periodRange("custom", new Date("2026-12-10T03:00:00.000Z"), {
      from: new Date("2026-12-20T03:00:00.000Z"),
      to: new Date("2026-12-01T03:00:00.000Z"),
    });
    expect(range.start.getTime()).toBeLessThan(range.end.getTime());
  });
});

describe("laporan", () => {
  it("omzet, HPP, biaya, dan laba bersih", () => {
    const result = summarizeSales(
      [sale({ id: "a" }), sale({ id: "b", total: 50_000, costTotal: 20_000, paidAmount: 20_000, status: "partial" })],
      [{ category: "Listrik", amount: 15_000, date: new Date("2026-12-04T05:00:00.000Z") }],
    );
    expect(result.summary.omzet).toBe(150_000);
    expect(result.summary.hpp).toBe(80_000);
    expect(result.summary.labaKotor).toBe(70_000);
    expect(result.summary.biaya).toBe(15_000);
    expect(result.summary.labaBersih).toBe(55_000);
    expect(result.summary.transaksi).toBe(2);
    expect(result.summary.rataRata).toBe(75_000);
    expect(result.summary.piutang).toBe(30_000);
  });

  it("penjualan batal tidak masuk omzet", () => {
    const result = summarizeSales([sale({ id: "x", status: "cancelled" })], []);
    expect(result.summary.omzet).toBe(0);
    expect(result.summary.transaksi).toBe(0);
  });

  it("penjualan di luar rentang tidak dihitung", () => {
    const result = summarizeSales(
      [sale({ id: "in" }), sale({ id: "out", date: new Date("2026-10-01T03:00:00.000Z") })],
      [],
      periodRange("month", new Date("2026-12-15T03:00:00.000Z")),
    );
    expect(result.summary.omzet).toBe(100_000);
  });

  it("produk dan pelanggan teratas", () => {
    const sales = [
      sale({ id: "1", customerName: "Dinda" }),
      sale({ id: "2", customerName: "Dinda", total: 40_000, paidAmount: 0, status: "unpaid" }),
      sale({ id: "3", customerName: "Bagas", items: [{ name: "Roti", qty: 5, price: 10_000, cost: 6_000, total: 50_000 }] }),
    ];
    expect(rankProducts(sales)[0].name).toBe("Kopi");
    expect(rankProducts(sales)[0].qty).toBe(4);
    const customers = rankCustomers(sales);
    expect(customers[0]).toMatchObject({ name: "Dinda", total: 140_000, transaksi: 2, piutang: 40_000 });
  });

  it("grafik harian melewati batas bulan", () => {
    const range = periodRange("custom", new Date("2026-12-01T03:00:00.000Z"), {
      from: new Date("2026-11-29T03:00:00.000Z"),
      to: new Date("2026-12-02T03:00:00.000Z"),
    });
    const series = dailyRevenue(
      [
        sale({ id: "n", date: new Date("2026-11-30T03:00:00.000Z") }),
        sale({ id: "d", date: new Date("2026-12-01T03:00:00.000Z"), total: 25_000, costTotal: 10_000 }),
      ],
      range,
    );
    expect(series).toHaveLength(4);
    expect(series[1]).toMatchObject({ day: "2026-11-30", omzet: 100_000, laba: 40_000 });
    expect(series[2]).toMatchObject({ day: "2026-12-01", omzet: 25_000, transaksi: 1 });
  });
});

describe("tutup kasir", () => {
  it("menghitung selisih uang laci", () => {
    expect(cashCloseSummary({ cashSales: 500_000, cashExpenses: 100_000, countedCash: 390_000 })).toEqual({
      expectedCash: 400_000,
      difference: -10_000,
      status: "kurang",
    });
    expect(cashCloseSummary({ cashSales: 100_000, cashExpenses: 0, countedCash: 100_000 }).status).toBe("pas");
  });
});
