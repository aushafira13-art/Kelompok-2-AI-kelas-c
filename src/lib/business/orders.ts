import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { wibDayKey } from "./range";
import { paymentStatus } from "./money";

/**
 * Alur pesanan makanan/lainnya. `selesai` dan `batal` final; koreksi mundur
 * hanya lewat pembatalan supaya riwayat status tetap jujur.
 */
export const ORDER_STATUSES = ["baru", "diproses", "siap", "selesai", "batal"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Langkah kerja yang masih bisa dilanjutkan (tanpa selesai/batal). */
export const ORDER_WORK_FLOW: OrderStatus[] = ["baru", "diproses", "siap", "selesai"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  baru: "Baru",
  diproses: "Diproses",
  siap: "Siap",
  selesai: "Selesai",
  batal: "Batal",
};

export const ORDER_STATUS_TONES: Record<OrderStatus, "neutral" | "warning" | "success" | "danger"> = {
  baru: "neutral",
  diproses: "warning",
  siap: "success",
  selesai: "success",
  batal: "danger",
};

export function isOrderStatus(value: string | null | undefined): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export function orderStatusLabel(value: string | null | undefined): string {
  return isOrderStatus(value) ? ORDER_STATUS_LABELS[value] : "—";
}

export function orderStatusTone(value: string | null | undefined): "neutral" | "warning" | "success" | "danger" {
  return isOrderStatus(value) ? ORDER_STATUS_TONES[value] : "neutral";
}

export function isFinalOrderStatus(value: string | null | undefined): boolean {
  return value === "selesai" || value === "batal";
}

/**
 * Perpindahan status yang sah:
 * - baru → diproses → siap → selesai (hanya maju satu langkah)
 * - batal boleh dari status mana pun yang belum final
 * - selesai/batal tidak bisa diubah lagi
 */
export function canTransitionOrder(from: string | null | undefined, to: OrderStatus): boolean {
  if (!isOrderStatus(from)) return to === "baru";
  if (from === "selesai" || from === "batal") return false;
  if (to === "batal") return true;
  const fromIndex = ORDER_WORK_FLOW.indexOf(from);
  const toIndex = ORDER_WORK_FLOW.indexOf(to);
  return fromIndex >= 0 && toIndex === fromIndex + 1;
}

export function nextOrderStatus(current: string | null | undefined): OrderStatus | null {
  if (!isOrderStatus(current)) return "baru";
  if (isFinalOrderStatus(current)) return null;
  const index = ORDER_WORK_FLOW.indexOf(current);
  if (index < 0) return "baru";
  return ORDER_WORK_FLOW[index + 1] ?? null;
}

/** Kunci idempoten untuk penjualan hasil pesanan. Stabil per pesanan. */
export function orderClientKey(orderId: string): string {
  return `order:${orderId}`;
}

export type OrderLineLike = { qty: number; price: number; cost?: number };

/** Total pesanan tanpa diskon: subtotal = total. Nominal dibulatkan ke rupiah. */
export function computeOrderTotals(lines: OrderLineLike[]): {
  subtotal: number;
  total: number;
  costTotal: number;
} {
  let subtotal = 0;
  let costTotal = 0;
  for (const line of lines) {
    const qty = Math.max(0, Math.trunc(line.qty));
    const price = Math.max(0, Math.round(line.price));
    const cost = Math.max(0, Math.round(line.cost ?? 0));
    subtotal += qty * price;
    costTotal += qty * cost;
  }
  return { subtotal, total: subtotal, costTotal };
}

/** DP dianggap pembayaran sebagian; sisa ditagih saat pesanan selesai. */
export function orderPaymentStatus(total: number, dpAmount: number): "paid" | "partial" | "unpaid" {
  return paymentStatus(total, Math.min(Math.max(0, Math.round(dpAmount)), Math.max(0, Math.round(total))));
}

export function orderRemaining(total: number, dpAmount: number): number {
  return Math.max(0, Math.round(total) - Math.min(Math.max(0, Math.round(dpAmount)), Math.max(0, Math.round(total))));
}

/** Nomor pesanan: PSN-20261208-001, urut per hari WIB. */
export function buildOrderCode(date: Date, sequence: number): string {
  const day = wibDayKey(date).replaceAll("-", "");
  const seq = String(Math.max(1, Math.trunc(sequence))).padStart(3, "0");
  return `PSN-${day}-${seq}`;
}

/** Pesan WA untuk mengabari pelanggan, disesuaikan statusnya. */
export function orderWhatsAppText(params: {
  businessName: string;
  customerName: string;
  code: string;
  status: OrderStatus;
  pickupAt: Date;
  deliveryType: string;
  total: number;
  dpAmount: number;
}): string {
  const when = formatDateID(params.pickupAt, { day: "numeric", month: "long", year: "numeric" });
  const how = params.deliveryType === "delivery" ? "dikirim" : "diambil";
  const remaining = orderRemaining(params.total, params.dpAmount);
  const lines = [`Halo Kak ${params.customerName}, pesanan ${params.code} dari ${params.businessName}.`];

  switch (params.status) {
    case "baru":
    case "diproses":
      lines.push(`Pesanan sudah kami catat untuk ${how} ${when}.`);
      break;
    case "siap":
      lines.push(`Pesanan sudah siap ${how} ${when}.`);
      break;
    case "selesai":
      lines.push(`Pesanan sudah selesai ${how} ${when}. Terima kasih ya 🙏`);
      break;
    case "batal":
      lines.push(`Mohon maaf, pesanan ini dibatalkan. Kalau mau, kami bantu buat pesanan baru.`);
      break;
  }

  lines.push(`Total ${formatRupiah(params.total)}${params.dpAmount > 0 ? `, DP ${formatRupiah(params.dpAmount)}` : ""}.`);
  if (remaining > 0 && params.status !== "batal") lines.push(`Sisa yang dibayar ${formatRupiah(remaining)}.`);
  return lines.join("\n");
}
