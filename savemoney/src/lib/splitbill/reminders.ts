import { wibParts } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { paymentInfoLines, type PaymentInfo } from "./share";

/**
 * Pengingat tanpa cron: umur tagihan dihitung saat halaman dibuka.
 * H+3 = perlu diingatkan, H+7 = sudah agak lama.
 */
export type ReminderStage = "none" | "h3" | "h7";

export type ReminderTone = "halus" | "tegas" | "terakhir";

export const REMINDER_TONES: { value: ReminderTone; label: string; description: string }[] = [
  { value: "halus", label: "Halus", description: "Sapa dulu, ingatkan tanpa menekan." },
  { value: "tegas", label: "Tegas", description: "Jelas nominal dan tenggatnya." },
  { value: "terakhir", label: "Terakhir", description: "Nada final sebelum ditutup." },
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Selisih hari kalender WIB, minimal 0. */
export function daysSince(start: Date, now: Date = new Date()): number {
  const a = wibParts(start);
  const b = wibParts(now);
  const startUtc = Date.UTC(a.year, a.month - 1, a.day);
  const nowUtc = Date.UTC(b.year, b.month - 1, b.day);
  return Math.max(0, Math.floor((nowUtc - startUtc) / MS_PER_DAY));
}

export function reminderStage(input: {
  createdAt: Date;
  now?: Date;
  amount: number;
  paidAmount: number;
}): { stage: ReminderStage; ageDays: number; needsReminder: boolean } {
  const ageDays = daysSince(input.createdAt, input.now ?? new Date());
  const settled = input.paidAmount >= input.amount || input.amount <= 0;
  if (settled) return { stage: "none", ageDays, needsReminder: false };
  const stage: ReminderStage = ageDays >= 7 ? "h7" : ageDays >= 3 ? "h3" : "none";
  return { stage, ageDays, needsReminder: stage !== "none" };
}

export function stageLabel(stage: ReminderStage, ageDays: number): string | null {
  if (stage === "h7") return `Belum dibayar ${ageDays} hari`;
  if (stage === "h3") return `Belum dibayar ${ageDays} hari`;
  return null;
}

export type ReminderMessageInput = {
  tone: ReminderTone;
  name: string;
  title: string;
  dateLabel: string;
  amount: number;
  paidAmount: number;
  hostName: string;
  paymentInfo?: PaymentInfo | null;
  ageDays?: number;
};

/** Template pesan siap kirim (satu ketukan). Tidak mengirim apa pun sendiri. */
export function buildReminderMessage(input: ReminderMessageInput): string {
  const remaining = Math.max(0, input.amount - input.paidAmount);
  const partial = input.paidAmount > 0;
  const paymentLines = input.paymentInfo ? paymentInfoLines(input.paymentInfo) : [];
  const transferBlock = paymentLines.length > 0 ? `\nTransfer ke:\n${paymentLines.join("\n")}` : "";
  const sisa = partial
    ? `Sisa ${formatRupiah(remaining)} dari total ${formatRupiah(input.amount)}`
    : `Nominalnya ${formatRupiah(input.amount)}`;

  if (input.tone === "halus") {
    return [
      `Hai ${input.name}, semoga harimu lancar ya.`,
      "",
      `Mau ingetin pelan-pelan soal *${input.title}* (${input.dateLabel}). ${sisa}.`,
      "Kalau sempat, transfer ke aku ya. Kalau ada kendala, bilang aja nanti kita atur.",
      transferBlock,
    ]
      .join("\n")
      .trim();
  }

  if (input.tone === "tegas") {
    return [
      `Hai ${input.name}, aku mau tindak lanjut tagihan *${input.title}* (${input.dateLabel}).`,
      "",
      `${sisa}. Sudah lewat beberapa hari sejak kita bayar bareng.`,
      "Tolong diselesaikan minggu ini ya, biar catatanku rapi.",
      transferBlock,
    ]
      .join("\n")
      .trim();
  }

  return [
    `Hai ${input.name}, ini pengingat terakhir soal *${input.title}* (${input.dateLabel}).`,
    "",
    `${sisa}.`,
    "Kalau sampai akhir minggu ini belum ada kabar, aku catat sebagai belum lunas dan kita bicarakan langsung ya.",
    "Aku terbuka kalau memang butuh waktu lebih, tinggal bilang.",
    transferBlock,
  ]
    .join("\n")
    .trim();
}
