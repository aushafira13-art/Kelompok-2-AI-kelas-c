import { z } from "zod";
import { isValidDateInput } from "@/lib/date";
import { normalizeWhatsApp } from "./share";
import { MAX_ITEMS, MAX_PARTICIPANTS, MAX_PERCENT } from "./types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(60, "Nama terlalu panjang, maksimal 60 karakter."),
  phone: z
    .string()
    .trim()
    .max(24, "Nomor terlalu panjang.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null))
    .refine((value) => value === null || normalizeWhatsApp(value) !== null, {
      message: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.",
    })
    .transform((value) => normalizeWhatsApp(value)),
  note: optionalText(120),
});

export type ContactInput = z.infer<typeof contactSchema>;

export const paymentInfoSchema = z.object({
  bankName: optionalText(40),
  accountNumber: optionalText(30),
  accountHolder: optionalText(60),
  ewalletName: optionalText(40),
  ewalletNumber: optionalText(30),
});

export type PaymentInfoInput = z.infer<typeof paymentInfoSchema>;

const participantSchema = z.object({
  contactId: z.string().trim().min(1).nullable().optional(),
  name: z.string().trim().min(1, "Nama peserta wajib diisi.").max(60),
  isHost: z.boolean().default(false),
});

const itemSchema = z.object({
  name: z.string().trim().min(1, "Nama item wajib diisi.").max(60),
  amount: z.number().int("Nominal item harus rupiah bulat.").min(1, "Nominal item minimal Rp 1."),
  participantIndexes: z.array(z.number().int().min(0)).max(MAX_PARTICIPANTS).default([]),
});

export const splitBillPayloadSchema = z
  .object({
    title: z.string().trim().min(2, "Nama acara minimal 2 karakter.").max(80),
    date: z.string().refine(isValidDateInput, "Tanggal tidak valid."),
    mode: z.enum(["equal", "items"]),
    total: z.number().int().min(0).max(2_000_000_000).default(0),
    taxPercent: z.number().min(0).max(MAX_PERCENT).default(0),
    servicePercent: z.number().min(0).max(MAX_PERCENT).default(0),
    note: optionalText(160),
    participants: z
      .array(participantSchema)
      .min(1, "Tambahkan minimal satu peserta.")
      .max(MAX_PARTICIPANTS, `Maksimal ${MAX_PARTICIPANTS} peserta.`),
    items: z.array(itemSchema).max(MAX_ITEMS, `Maksimal ${MAX_ITEMS} item.`).default([]),
  })
  .superRefine((value, ctx) => {
    const hosts = value.participants.filter((participant) => participant.isHost);
    if (hosts.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["participants"],
        message: "Pilih tepat satu orang yang membayar dulu (termasuk kamu sendiri).",
      });
    }
    if (value.mode === "equal" && value.total <= 0) {
      ctx.addIssue({ code: "custom", path: ["total"], message: "Isi total tagihan." });
    }
    if (value.mode === "items" && value.items.length === 0) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "Tambahkan minimal satu item." });
    }
    value.items.forEach((item, index) => {
      if (item.participantIndexes.some((i) => i >= value.participants.length)) {
        ctx.addIssue({ code: "custom", path: ["items", index], message: "Peserta item tidak dikenal." });
      }
    });
  });

export type SplitBillPayload = z.infer<typeof splitBillPayloadSchema>;

export const debtSchema = z.object({
  direction: z.enum(["owed_to_me", "i_owe"]),
  contactId: z.string().trim().min(1).nullable().optional(),
  contactName: z.string().trim().min(2, "Nama orang minimal 2 karakter.").max(60),
  amount: z
    .number()
    .int("Nominal harus rupiah bulat.")
    .min(1, "Nominal minimal Rp 1.")
    .max(2_000_000_000),
  description: optionalText(160),
  dueDate: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null))
    .refine((value) => value === null || isValidDateInput(value), "Tanggal tidak valid."),
});

export type DebtInput = z.infer<typeof debtSchema>;

export const debtPaymentSchema = z.object({
  debtId: z.string().trim().min(1),
  amount: z.number().int().min(1, "Nominal minimal Rp 1."),
  note: optionalText(120),
});
