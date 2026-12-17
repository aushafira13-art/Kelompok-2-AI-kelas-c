import type { OrderStatus, SaleStatus } from "./types";

export const ORDER_STATUS_FLOW: OrderStatus[] = ["received", "processing", "ready", "picked"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  received: "Diterima",
  processing: "Diproses",
  ready: "Siap diambil",
  picked: "Sudah diambil",
};

export const ORDER_STATUS_HINTS: Record<OrderStatus, string> = {
  received: "Cucian sudah masuk dan sedang diantre.",
  processing: "Sedang dicuci/dikeringkan.",
  ready: "Siap diambil di tempat.",
  picked: "Sudah diterima pelanggan.",
};

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUS_FLOW as string[]).includes(value);
}

export function orderStatusLabel(value: string | null | undefined): string {
  return value && isOrderStatus(value) ? ORDER_STATUS_LABELS[value] : "—";
}

/** Alur hanya maju satu langkah; koreksi mundur harus lewat pembatalan. */
export function canTransitionOrder(from: string | null | undefined, to: OrderStatus): boolean {
  if (!from || !isOrderStatus(from)) return to === "received";
  const fromIndex = ORDER_STATUS_FLOW.indexOf(from);
  const toIndex = ORDER_STATUS_FLOW.indexOf(to);
  return toIndex === fromIndex + 1;
}

export function nextOrderStatus(current: string | null | undefined): OrderStatus | null {
  if (!current || !isOrderStatus(current)) return "received";
  const index = ORDER_STATUS_FLOW.indexOf(current);
  return ORDER_STATUS_FLOW[index + 1] ?? null;
}

/** Berapa hari order sudah menunggu sejak diterima. */
export function daysWaiting(date: Date, now: Date = new Date()): number {
  const diff = now.getTime() - date.getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

/** Order yang belum diambil dan sudah lewat estimasi selesai. */
export function isOverdue(
  sale: { orderStatus?: string | null; dueAt?: Date | null },
  now: Date = new Date(),
): boolean {
  if (sale.orderStatus === "picked" || sale.orderStatus === "cancelled") return false;
  if (!sale.dueAt) return false;
  return sale.dueAt.getTime() < now.getTime();
}

export function saleStatusLabel(value: string | null | undefined): string {
  switch (value) {
    case "paid":
      return "Lunas";
    case "partial":
      return "DP";
    case "unpaid":
      return "Belum bayar";
    case "cancelled":
      return "Dibatalkan";
    default:
      return "—";
  }
}

export function saleStatusTone(value: string | null | undefined): "green" | "amber" | "red" | "slate" {
  switch (value) {
    case "paid":
      return "green";
    case "partial":
      return "amber";
    case "unpaid":
      return "red";
    default:
      return "slate";
  }
}

export function orderStatusTone(value: string | null | undefined): "green" | "amber" | "red" | "blue" | "slate" {
  switch (value) {
    case "received":
      return "blue";
    case "processing":
      return "amber";
    case "ready":
      return "green";
    case "picked":
      return "slate";
    default:
      return "slate";
  }
}

export function isSaleStatus(value: string): value is SaleStatus {
  return value === "paid" || value === "partial" || value === "unpaid" || value === "cancelled";
}

/** Penjualan yang sudah dibatalkan tidak bisa dibatalkan lagi. */
export function canCancelSale(status: string | null | undefined): boolean {
  return status !== "cancelled";
}
