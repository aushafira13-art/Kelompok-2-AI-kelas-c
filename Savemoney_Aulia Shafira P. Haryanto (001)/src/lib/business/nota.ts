import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { whatsappLink } from "@/lib/splitbill/share";
import type { BusinessType, SaleItemLike } from "./types";
import { wibDayKey } from "./range";

const CODE_PREFIX: Record<BusinessType, string> = {
  warung: "WRG",
  laundry: "LDY",
  makanan: "MKN",
  lainnya: "USH",
};

export function saleCodePrefix(type: string | null | undefined): string {
  return CODE_PREFIX[(type as BusinessType) ?? "lainnya"] ?? "USH";
}

/** Nomor nota: WRG-20261204-001. Urutan dihitung per hari WIB. */
export function buildSaleCode(type: string | null | undefined, date: Date, sequence: number): string {
  const prefix = saleCodePrefix(type);
  const day = wibDayKey(date).replaceAll("-", "");
  const seq = String(Math.max(1, Math.trunc(sequence))).padStart(3, "0");
  return `${prefix}-${day}-${seq}`;
}

/** Urutan berikutnya dari nomor terakhir hari itu (null bila belum ada). */
export function nextSequence(lastCode: string | null | undefined): number {
  if (!lastCode) return 1;
  const match = /-(\d+)$/.exec(lastCode);
  return match ? Number(match[1]) + 1 : 1;
}

export type ReceiptBusiness = {
  name: string;
  contact?: string | null;
  address?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  accountHolder?: string | null;
  qrisLabel?: string | null;
};

export type ReceiptInput = {
  business: ReceiptBusiness;
  code: string;
  date: Date;
  customerName?: string | null;
  items: SaleItemLike[];
  subtotal: number;
  discountAmount: number;
  total: number;
  paidAmount: number;
  paymentMethod: string;
  note?: string | null;
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Tunai",
  qris: "QRIS",
  transfer: "Transfer",
  kasbon: "Kasbon",
};

export function paymentMethodLabel(method: string): string {
  return PAYMENT_LABELS[method] ?? method;
}

/**
 * Teks nota untuk disalin/dibagikan. Tidak ada klaim pengiriman otomatis:
 * pengguna sendiri yang menekan tombol bagikan.
 */
export function receiptText(input: ReceiptInput): string {
  const lines: string[] = [];
  lines.push(input.business.name);
  if (input.business.address) lines.push(input.business.address);
  if (input.business.contact) lines.push(`Telp/WA: ${input.business.contact}`);
  lines.push(`Nota ${input.code} • ${formatDateID(input.date, { day: "numeric", month: "short", year: "numeric" })}`);
  if (input.customerName) lines.push(`Pelanggan: ${input.customerName}`);
  lines.push("");
  for (const item of input.items) {
    lines.push(`${item.name} ${item.qty}${item.unit ? ` ${item.unit}` : ""} x ${formatRupiah(item.price)} = ${formatRupiah(item.total)}`);
  }
  lines.push("");
  lines.push(`Subtotal: ${formatRupiah(input.subtotal)}`);
  if (input.discountAmount > 0) lines.push(`Diskon: -${formatRupiah(input.discountAmount)}`);
  lines.push(`Total: ${formatRupiah(input.total)}`);
  lines.push(`Bayar (${paymentMethodLabel(input.paymentMethod)}): ${formatRupiah(input.paidAmount)}`);
  const due = Math.max(0, input.total - input.paidAmount);
  if (due > 0) lines.push(`Sisa: ${formatRupiah(due)}`);
  if (input.note) lines.push(`Catatan: ${input.note}`);

  const payLines: string[] = [];
  if (input.business.bankName && input.business.accountNumber) {
    payLines.push(
      `${input.business.bankName} ${input.business.accountNumber}${input.business.accountHolder ? ` a.n. ${input.business.accountHolder}` : ""}`,
    );
  }
  if (input.business.qrisLabel) payLines.push(`QRIS: ${input.business.qrisLabel}`);
  if (payLines.length > 0) {
    lines.push("");
    lines.push("Pembayaran:");
    lines.push(...payLines);
  }
  lines.push("");
  lines.push("Terima kasih sudah belanja 🙏");
  return lines.join("\n").trim();
}

/** Tautan wa.me untuk mengirim nota ke pelanggan. */
export function receiptWhatsAppLink(phone: string | null | undefined, text: string): string | null {
  return whatsappLink(phone, text);
}

/** Pesan sopan untuk menagih kasbon. */
export function kasbonReminderText(params: {
  businessName: string;
  customerName: string;
  amount: number;
  code?: string | null;
  dueDate?: Date | null;
}): string {
  const parts = [
    `Halo Kak ${params.customerName}, semoga sehat selalu.`,
    `Kami dari ${params.businessName} mau mengingatkan catatan kasbon sebesar ${formatRupiah(params.amount)}${params.code ? ` (nota ${params.code})` : ""}.`,
  ];
  if (params.dueDate) {
    parts.push(`Jatuh temponya ${formatDateID(params.dueDate, { day: "numeric", month: "long", year: "numeric" })}.`);
  }
  parts.push("Kalau sudah sempat, mohon diselesaikan ya. Kalau ada kendala, kabari saja, nanti kami sesuaikan.");
  parts.push("Terima kasih banyak 🙏");
  return parts.join("\n\n");
}

/** Pesan "cucian Anda sudah siap" untuk laundry. */
export function orderReadyText(params: {
  businessName: string;
  customerName: string;
  code: string;
  total?: number;
}): string {
  return [
    `Halo Kak ${params.customerName}, cucian Anda di ${params.businessName} sudah siap diambil 🧺`,
    `Nomor nota: ${params.code}${params.total ? ` • Total ${formatRupiah(params.total)}` : ""}`,
    "Silakan datang saat jam buka. Terima kasih 🙏",
  ].join("\n\n");
}

/** Ringkasan order laundry untuk daftar "belum diambil". */
export function orderWaitingLabel(days: number): string {
  if (days <= 0) return "Hari ini";
  if (days === 1) return "1 hari";
  return `${days} hari`;
}
