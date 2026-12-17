import { formatRupiah } from "@/lib/utils";

/** Info pembayaran yang diisi pengguna di Pengaturan. Semua opsional. */
export type PaymentInfo = {
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  ewalletName: string | null;
  ewalletNumber: string | null;
};

export const EMPTY_PAYMENT_INFO: PaymentInfo = {
  bankName: null,
  accountNumber: null,
  accountHolder: null,
  ewalletName: null,
  ewalletNumber: null,
};

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Baca JSON dari UserSettings.paymentInfo dengan aman. */
export function parsePaymentInfo(raw: string | null | undefined): PaymentInfo {
  if (!raw) return { ...EMPTY_PAYMENT_INFO };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      bankName: clean(parsed.bankName),
      accountNumber: clean(parsed.accountNumber),
      accountHolder: clean(parsed.accountHolder),
      ewalletName: clean(parsed.ewalletName),
      ewalletNumber: clean(parsed.ewalletNumber),
    };
  } catch {
    return { ...EMPTY_PAYMENT_INFO };
  }
}

export function hasPaymentInfo(info: PaymentInfo): boolean {
  return Boolean(
    (info.bankName && info.accountNumber) || (info.ewalletName && info.ewalletNumber),
  );
}

export function paymentInfoLines(info: PaymentInfo): string[] {
  const lines: string[] = [];
  if (info.bankName && info.accountNumber) {
    lines.push(
      `${info.bankName} ${info.accountNumber}${info.accountHolder ? ` a.n. ${info.accountHolder}` : ""}`,
    );
  }
  if (info.ewalletName && info.ewalletNumber) {
    lines.push(`${info.ewalletName} ${info.ewalletNumber}`);
  }
  return lines;
}

/** "0812-3456-7890" / "+62 812..." → "6281234567890". Null bila tidak valid. */
export function normalizeWhatsApp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return null;
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

/** Tautan wa.me. Null bila nomor tidak bisa dinormalisasi. */
export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const normalized = normalizeWhatsApp(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/** Tautan bagikan Telegram (tanpa nomor tujuan, pengguna pilih sendiri). */
export function telegramShareLink(text: string, url?: string): string {
  const parts = [`text=${encodeURIComponent(text)}`];
  if (url) parts.unshift(`url=${encodeURIComponent(url)}`);
  return `https://t.me/share/url?${parts.join("&")}`;
}

export type BillShareInput = {
  title: string;
  /** Sudah diformat, mis. "4 Desember 2026". */
  dateLabel: string;
  hostName: string;
  total: number;
  participants: { name: string; amount: number }[];
  paymentInfo?: PaymentInfo | null;
  note?: string | null;
};

/** Ringkasan tagihan siap tempel ke WhatsApp/Telegram. */
export function buildBillText(input: BillShareInput): string {
  const lines: string[] = [
    `*${input.title}*`,
    `${input.dateLabel} · dibayar dulu oleh ${input.hostName}`,
    "",
    `Total: ${formatRupiah(input.total)}`,
    "",
    "Pembagian:",
  ];

  for (const participant of input.participants) {
    lines.push(`• ${participant.name}: ${formatRupiah(participant.amount)}`);
  }

  const info = input.paymentInfo ?? null;
  const paymentLines = info ? paymentInfoLines(info) : [];
  if (paymentLines.length > 0) {
    lines.push("", "Transfer ke:");
    lines.push(...paymentLines);
  }

  if (input.note?.trim()) {
    lines.push("", input.note.trim());
  }

  lines.push("", "Kalau sudah transfer, kabari aku ya. Terima kasih!");
  return lines.join("\n");
}

/** Pesan untuk satu peserta (dipakai saat menagih). */
export function buildParticipantBillText(input: {
  name: string;
  title: string;
  dateLabel: string;
  amount: number;
  hostName: string;
  paymentInfo?: PaymentInfo | null;
}): string {
  const lines = [
    `Hai ${input.name}!`,
    "",
    `Tagihan *${input.title}* (${input.dateLabel}) bagianmu ${formatRupiah(input.amount)}.`,
    `Aku (${input.hostName}) sudah bayar dulu di tempat.`,
  ];

  const paymentLines = input.paymentInfo ? paymentInfoLines(input.paymentInfo) : [];
  if (paymentLines.length > 0) {
    lines.push("", "Transfer ke:");
    lines.push(...paymentLines);
  }

  lines.push("", "Makasih ya!");
  return lines.join("\n");
}
