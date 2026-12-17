import { describe, expect, it } from "vitest";

import { NEW_USER_WINDOW_DAYS, newUserCutoff, paidRevenue } from "./summary";

describe("newUserCutoff", () => {
  it("mundur 7 hari dari sekarang", () => {
    const now = new Date("2026-12-17T10:00:00.000Z");
    const cutoff = newUserCutoff(now);
    expect(NEW_USER_WINDOW_DAYS).toBe(7);
    expect(now.getTime() - cutoff.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("paidRevenue", () => {
  const monthStart = new Date("2026-12-01T00:00:00.000Z");

  it("menjumlah harga paket hanya dari pembayaran yang punya paidAt", () => {
    const rows = [
      { priceRupiah: 15_000, paidAt: new Date("2026-12-02T00:00:00.000Z") },
      { priceRupiah: 150_000, paidAt: new Date("2026-12-05T00:00:00.000Z") },
      { priceRupiah: 15_000, paidAt: null },
    ];
    expect(paidRevenue(rows)).toBe(165_000);
  });

  it("dengan since hanya menghitung bulan berjalan", () => {
    const rows = [
      { priceRupiah: 15_000, paidAt: new Date("2026-11-30T23:59:59.000Z") },
      { priceRupiah: 15_000, paidAt: new Date("2026-12-01T00:00:00.000Z") },
      { priceRupiah: 150_000, paidAt: new Date("2026-12-10T00:00:00.000Z") },
    ];
    expect(paidRevenue(rows, monthStart)).toBe(165_000);
  });

  it("mengabaikan harga tidak valid", () => {
    const rows = [
      { priceRupiah: 0, paidAt: new Date("2026-12-02T00:00:00.000Z") },
      { priceRupiah: -5, paidAt: new Date("2026-12-02T00:00:00.000Z") },
      { priceRupiah: Number.NaN, paidAt: new Date("2026-12-02T00:00:00.000Z") },
    ];
    expect(paidRevenue(rows)).toBe(0);
  });

  it("daftar kosong menghasilkan 0", () => {
    expect(paidRevenue([])).toBe(0);
  });
});
