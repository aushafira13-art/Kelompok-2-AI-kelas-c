import { describe, expect, it } from "vitest";
import {
  buildOrderCode,
  canTransitionOrder,
  computeOrderTotals,
  isFinalOrderStatus,
  nextOrderStatus,
  orderClientKey,
  orderPaymentStatus,
  orderRemaining,
  orderStatusLabel,
  orderWhatsAppText,
} from "./orders";

describe("alur status pesanan", () => {
  it("maju satu langkah dari baru sampai selesai", () => {
    expect(canTransitionOrder("baru", "diproses")).toBe(true);
    expect(canTransitionOrder("diproses", "siap")).toBe(true);
    expect(canTransitionOrder("siap", "selesai")).toBe(true);
  });

  it("menolak lompat status", () => {
    expect(canTransitionOrder("baru", "siap")).toBe(false);
    expect(canTransitionOrder("baru", "selesai")).toBe(false);
    expect(canTransitionOrder("diproses", "selesai")).toBe(false);
  });

  it("batal boleh dari status kerja mana pun", () => {
    expect(canTransitionOrder("baru", "batal")).toBe(true);
    expect(canTransitionOrder("diproses", "batal")).toBe(true);
    expect(canTransitionOrder("siap", "batal")).toBe(true);
  });

  it("selesai dan batal bersifat final", () => {
    expect(isFinalOrderStatus("selesai")).toBe(true);
    expect(isFinalOrderStatus("batal")).toBe(true);
    expect(canTransitionOrder("selesai", "batal")).toBe(false);
    expect(canTransitionOrder("selesai", "siap")).toBe(false);
    expect(canTransitionOrder("batal", "baru")).toBe(false);
    expect(nextOrderStatus("selesai")).toBeNull();
    expect(nextOrderStatus("batal")).toBeNull();
  });

  it("status tak dikenal tidak bisa dilanjutkan", () => {
    expect(canTransitionOrder("entah", "diproses")).toBe(false);
    expect(canTransitionOrder(null, "baru")).toBe(true);
    expect(orderStatusLabel("siap")).toBe("Siap");
    expect(orderStatusLabel("entah")).toBe("—");
  });
});

describe("anti-duplikasi penjualan dari pesanan", () => {
  it("kunci idempoten stabil untuk pesanan yang sama", () => {
    expect(orderClientKey("ord_123")).toBe("order:ord_123");
    expect(orderClientKey("ord_123")).toBe(orderClientKey("ord_123"));
    expect(orderClientKey("ord_123")).not.toBe(orderClientKey("ord_456"));
  });

  it("kunci berbeda per pesanan sehingga nota tidak saling menimpa", () => {
    const keys = new Set([orderClientKey("a"), orderClientKey("b"), orderClientKey("a")]);
    expect(keys.size).toBe(2);
  });
});

describe("nominal pesanan dan DP", () => {
  const lines = [
    { qty: 2, price: 15_000, cost: 9_000 },
    { qty: 1, price: 20_000, cost: 12_500 },
  ];

  it("subtotal = total, HPP dijumlah terpisah", () => {
    expect(computeOrderTotals(lines)).toEqual({ subtotal: 50_000, total: 50_000, costTotal: 30_500 });
  });

  it("DP penuh jadi lunas, DP sebagian jadi partial, tanpa DP belum bayar", () => {
    expect(orderPaymentStatus(50_000, 50_000)).toBe("paid");
    expect(orderPaymentStatus(50_000, 60_000)).toBe("paid");
    expect(orderPaymentStatus(50_000, 20_000)).toBe("partial");
    expect(orderPaymentStatus(50_000, 0)).toBe("unpaid");
  });

  it("DP tidak melebihi total saat dihitung sisanya", () => {
    expect(orderRemaining(50_000, 20_000)).toBe(30_000);
    expect(orderRemaining(50_000, 90_000)).toBe(0);
    expect(orderRemaining(50_000, -5_000)).toBe(50_000);
  });
});

describe("nomor pesanan dan pesan WA", () => {
  const day = new Date("2026-12-08T03:00:00.000Z"); // 10.00 WIB

  it("nomor pesanan memakai tanggal WIB dan urutan tiga digit", () => {
    expect(buildOrderCode(day, 1)).toBe("PSN-20261208-001");
    expect(buildOrderCode(day, 42)).toBe("PSN-20261208-042");
    expect(buildOrderCode(day, 0)).toBe("PSN-20261208-001");
  });

  it("pesan siap menyebut status, tanggal, total, dan sisa", () => {
    const text = orderWhatsAppText({
      businessName: "Dapur Aull",
      customerName: "Rina",
      code: "PSN-20261208-001",
      status: "siap",
      pickupAt: new Date("2026-12-09T02:00:00.000Z"),
      deliveryType: "pickup",
      total: 50_000,
      dpAmount: 20_000,
    });
    expect(text).toContain("Rina");
    expect(text).toContain("PSN-20261208-001");
    expect(text).toContain("sudah siap diambil");
    expect(text).toContain("Rp 50.000");
    expect(text).toContain("Sisa yang dibayar Rp 30.000");
  });

  it("pesan batal tidak menagih sisa", () => {
    const text = orderWhatsAppText({
      businessName: "Dapur Aull",
      customerName: "Rina",
      code: "PSN-20261208-002",
      status: "batal",
      pickupAt: day,
      deliveryType: "delivery",
      total: 25_000,
      dpAmount: 0,
    });
    expect(text).toContain("dibatalkan");
    expect(text).not.toContain("Sisa yang dibayar");
  });
});
