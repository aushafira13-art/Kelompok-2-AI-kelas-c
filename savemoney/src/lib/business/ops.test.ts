import { describe, expect, it } from "vitest";
import { buildSaleCode, kasbonReminderText, nextSequence, orderReadyText, receiptText } from "./nota";
import { canTransitionOrder, daysWaiting, isOverdue, nextOrderStatus } from "./status";
import {
  cancelStockDrafts,
  lowStockProducts,
  pendingMovements,
  saleStockDrafts,
  stockByProduct,
  stockLevel,
} from "./stock";

describe("alur status laundry", () => {
  it("hanya boleh maju satu langkah", () => {
    expect(canTransitionOrder("received", "processing")).toBe(true);
    expect(canTransitionOrder("received", "ready")).toBe(false);
    expect(canTransitionOrder("ready", "picked")).toBe(true);
    expect(canTransitionOrder("picked", "picked")).toBe(false);
    expect(nextOrderStatus("ready")).toBe("picked");
    expect(nextOrderStatus("picked")).toBeNull();
    expect(nextOrderStatus(null)).toBe("received");
  });

  it("menelusuri satu pesanan dari diterima sampai diambil", () => {
    const steps: string[] = [];
    let current: string | null = null;
    for (let guard = 0; guard < 10; guard += 1) {
      const next = nextOrderStatus(current);
      if (!next) break;
      expect(canTransitionOrder(current, next)).toBe(true);
      steps.push(next);
      current = next;
    }
    expect(steps).toEqual(["received", "processing", "ready", "picked"]);
    expect(current).toBe("picked");
    expect(nextOrderStatus(current)).toBeNull();
  });

  it("menolak lompat dan mundur", () => {
    expect(canTransitionOrder("received", "picked")).toBe(false);
    expect(canTransitionOrder("processing", "received")).toBe(false);
    expect(canTransitionOrder("picked", "ready")).toBe(false);
    expect(canTransitionOrder(null, "processing")).toBe(false);
  });

  it("menandai order lewat estimasi dan menghitung umur", () => {
    const now = new Date("2026-12-04T10:00:00.000Z");
    expect(isOverdue({ orderStatus: "ready", dueAt: new Date("2026-12-03T10:00:00.000Z") }, now)).toBe(true);
    expect(isOverdue({ orderStatus: "picked", dueAt: new Date("2026-12-03T10:00:00.000Z") }, now)).toBe(false);
    expect(daysWaiting(new Date("2026-12-01T10:00:00.000Z"), now)).toBe(3);
  });
});

describe("buku stok", () => {
  it("stok adalah jumlah mutasi", () => {
    const movements = [
      { productId: "p1", delta: 10, reason: "restock", refId: "e1" },
      { productId: "p1", delta: -3, reason: "sale", refId: "s1" },
      { productId: "p2", delta: 5, reason: "restock", refId: "e1" },
    ];
    expect(stockLevel(movements)).toBe(12);
    expect(stockByProduct(movements).get("p1")).toBe(7);
  });

  it("menandai stok menipis di bawah minimum", () => {
    const products = [
      { id: "p1", name: "Kopi", unit: "pcs", trackStock: true, minStock: 5 },
      { id: "p2", name: "Gula", unit: "kg", trackStock: true, minStock: 2 },
      { id: "p3", name: "Jasa", unit: "pcs", trackStock: false, minStock: 0 },
    ];
    const low = lowStockProducts(products, new Map([["p1", 3], ["p2", 10], ["p3", 0]]));
    expect(low.map((item) => item.name)).toEqual(["Kopi"]);
    expect(low[0].shortage).toBe(2);
  });

  it("mutasi penjualan dan pembatalan memakai kunci berbeda", () => {
    const lines = [{ id: "i1", productId: "p1", name: "Kopi", qty: 2, price: 10_000, cost: 4_000, trackStock: true }];
    expect(saleStockDrafts(lines)).toEqual([
      { productId: "p1", delta: -2, reason: "sale", refId: "i1", unitCost: 4_000 },
    ]);
    expect(cancelStockDrafts("sale1", lines)[0]).toMatchObject({ delta: 2, reason: "cancel", refId: "sale1:i1" });
  });

  it("hanya menulis mutasi yang belum ada", () => {
    const drafts = [
      { productId: "p1", delta: -2, reason: "sale", refId: "i1" },
      { productId: "p1", delta: -1, reason: "sale", refId: "i2" },
    ];
    const pending = pendingMovements(drafts, [{ productId: "p1", reason: "sale", refId: "i1" }]);
    expect(pending).toHaveLength(1);
    expect(pending[0].refId).toBe("i2");
  });
});

describe("nota", () => {
  it("nomor nota berurutan per hari", () => {
    const date = new Date("2026-12-04T03:00:00.000Z");
    expect(buildSaleCode("warung", date, 1)).toBe("WRG-20261204-001");
    expect(buildSaleCode("laundry", date, 12)).toBe("LDY-20261204-012");
    expect(nextSequence("WRG-20261204-009")).toBe(10);
    expect(nextSequence(null)).toBe(1);
  });

  it("teks nota memuat item, total, dan info pembayaran", () => {
    const text = receiptText({
      business: {
        name: "Warung Bu Sari",
        address: "Jl. Melati 3",
        bankName: "BCA",
        accountNumber: "1234567890",
        accountHolder: "Budi Santoso",
        qrisLabel: "QRIS Warung Bu Sari",
      },
      code: "WRG-20261204-001",
      date: new Date("2026-12-04T03:00:00.000Z"),
      customerName: "Dinda",
      items: [{ name: "Kopi", unit: "pcs", qty: 2, price: 10_000, cost: 4_000, total: 20_000 }],
      subtotal: 20_000,
      discountAmount: 2_000,
      total: 18_000,
      paidAmount: 10_000,
      paymentMethod: "kasbon",
    });
    expect(text).toContain("WRG-20261204-001");
    expect(text).toContain("Kopi 2 pcs x Rp 10.000 = Rp 20.000");
    expect(text).toContain("Diskon: -Rp 2.000");
    expect(text).toContain("Sisa: Rp 8.000");
    expect(text).toContain("BCA 1234567890 a.n. Budi Santoso");
    expect(text).toContain("QRIS Warung Bu Sari");
  });

  it("pesan kasbon dan cucian siap bernada sopan", () => {
    const kasbon = kasbonReminderText({
      businessName: "Warung Bu Sari",
      customerName: "Bagas",
      amount: 45_000,
      code: "WRG-20261204-003",
      dueDate: new Date("2026-12-10T03:00:00.000Z"),
    });
    expect(kasbon).toContain("Halo Kak Bagas");
    expect(kasbon).toContain("Rp 45.000");
    expect(kasbon).toContain("Terima kasih");

    const ready = orderReadyText({ businessName: "Laundry Bersih", customerName: "Rani", code: "LDY-20261204-002", total: 25_000 });
    expect(ready).toContain("sudah siap diambil");
    expect(ready).toContain("LDY-20261204-002");
  });
});
