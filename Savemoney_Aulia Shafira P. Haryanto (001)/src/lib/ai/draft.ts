import "server-only";
import { z } from "zod";
import { isValidDateInput, toDateInputValue } from "@/lib/date";
import { parseAmountFromText, parseIndonesianAmount } from "@/lib/money";
import { suggestCategorySlug } from "@/lib/category-rules";
import type { CategoryOption } from "@/lib/queries/transactions";

/**
 * Ambang keyakinan. Di bawah nilai ini UI wajib menandai hasil sebagai
 * "perlu dicek" dan meminta pengguna mengonfirmasi kategori.
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;
export const MAX_INTERPRET_TEXT = 200;

export const interpretRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, "Tulis minimal dua karakter, misalnya “kopi 8rb”.")
    .max(MAX_INTERPRET_TEXT, "Kalimat terlalu panjang. Ringkas jadi satu baris."),
});

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : null));

/**
 * Skema keluaran AI untuk kategorisasi teks. Nominal sengaja TIDAK diminta:
 * nominal selalu diparsing di kode agar tidak bisa dikarang model.
 */
export const aiDraftSchema = z.object({
  categorySlug: nullableText(40),
  merchant: nullableText(80),
  note: nullableText(MAX_INTERPRET_TEXT),
  date: nullableText(10),
  confidence: z.number().min(0).max(1),
});

export type AiDraftOutput = z.infer<typeof aiDraftSchema>;

const amountValue = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((value) => {
    if (value == null) return null;
    if (typeof value === "number") {
      return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
    }
    return parseIndonesianAmount(value);
  });

export const receiptItemSchema = z.object({
  name: z.string().trim().min(1).max(60),
  amount: amountValue,
});

export const receiptAiSchema = z.object({
  store: nullableText(80),
  date: nullableText(10),
  total: amountValue,
  items: z.array(receiptItemSchema).max(50).default([]),
  confidence: z.number().min(0).max(1),
});

export type ReceiptAiOutput = z.infer<typeof receiptAiSchema>;

export type DraftOrigin = "ai" | "merchant-rule" | "rules" | "none";

export type InterpretDraft = {
  amount: number | null;
  categorySlug: string | null;
  categoryId: string | null;
  merchant: string | null;
  note: string | null;
  /** Selalu YYYY-MM-DD. */
  date: string;
  confidence: number;
  needsConfirmation: boolean;
  origin: DraftOrigin;
  rawInput: string;
};

export type ReceiptDraft = {
  store: string | null;
  date: string;
  total: number | null;
  items: { name: string; amount: number | null }[];
  confidence: number;
  needsConfirmation: boolean;
};

const NUMBER_WORDS = new Set([
  "nol",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
  "selusin",
  "puluh",
  "ratus",
  "ribu",
  "ribuan",
  "juta",
  "jutaan",
  "setengah",
]);

const FILLER_WORDS = new Set([
  "tadi",
  "barusan",
  "habis",
  "beli",
  "bayar",
  "jajan",
  "makan",
  "minum",
  "untuk",
  "buat",
  "di",
  "ke",
  "dari",
  "sama",
  "dengan",
  "udah",
  "sudah",
  "aku",
  "saya",
  "gue",
  "gua",
  "nya",
  "yang",
  "buat",
  "pesan",
  "order",
]);

/** Buang nominal, kata angka, dan kata pengantar agar tersisa nama merchant. */
export function guessMerchant(text: string): string | null {
  const withoutDigits = text
    .replace(/\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?\b/g, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:rb|ribu|k|jt|juta|ratus)?\b/gi, " ")
    .replace(/rp\.?\s*/gi, " ");

  const words = withoutDigits
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !NUMBER_WORDS.has(word) && !FILLER_WORDS.has(word));

  if (words.length === 0) return null;

  const merchant = words
    .slice(0, 4)
    .join(" ")
    .slice(0, 40)
    .trim();
  if (!merchant) return null;
  return merchant.replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

/**
 * Kunci pencocokan aturan merchant: huruf kecil, tanpa tanda baca, spasi rapi.
 * Null bila terlalu pendek atau hanya berisi angka (tidak layak jadi aturan).
 */
export function normalizeMerchantKey(merchant: string | null | undefined): string | null {
  if (!merchant) return null;
  const key = merchant
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (key.length < 2) return null;
  if (!/[a-z]/.test(key)) return null;
  return key.slice(0, 60);
}

function findCategoryBySlug(categories: CategoryOption[], slug: string | null) {
  if (!slug) return null;
  const normalized = slug.toLowerCase();
  return (
    categories.find((category) => category.slug === normalized) ??
    categories.find((category) => category.slug.replace(/-/g, "") === normalized.replace(/-/g, "")) ??
    null
  );
}

/** Hasil dari aturan kata kunci lokal; dipakai saat AI tidak tersedia/gagal. */
export function buildRuleDraft(
  text: string,
  categories: CategoryOption[],
  today: string = toDateInputValue(),
): InterpretDraft {
  const parsed = parseAmountFromText(text);
  const slug = suggestCategorySlug(text);
  const category = findCategoryBySlug(categories, slug);
  const confidence = category ? 0.55 : 0;

  return {
    amount: parsed?.amount ?? null,
    categorySlug: category?.slug ?? null,
    categoryId: category?.id ?? null,
    merchant: guessMerchant(text),
    note: text.trim(),
    date: today,
    confidence,
    needsConfirmation: confidence < LOW_CONFIDENCE_THRESHOLD,
    origin: category ? "rules" : "none",
    rawInput: text.trim(),
  };
}

/**
 * Ubah keluaran AI (yang sudah lolos Zod) menjadi draft siap pakai.
 * Nominal tetap dari parser kode; slug yang tidak dikenal jatuh ke aturan lokal.
 */
export function draftFromAi(
  output: AiDraftOutput,
  text: string,
  categories: CategoryOption[],
  today: string = toDateInputValue(),
): InterpretDraft {
  const parsed = parseAmountFromText(text);
  const aiCategory = findCategoryBySlug(categories, output.categorySlug);
  const fallbackCategory = aiCategory
    ? null
    : findCategoryBySlug(categories, suggestCategorySlug(text));

  const category = aiCategory ?? fallbackCategory;
  const confidence = aiCategory ? output.confidence : Math.min(output.confidence, 0.5);
  const date = output.date && isValidDateInput(output.date) ? output.date : today;

  return {
    amount: parsed?.amount ?? null,
    categorySlug: category?.slug ?? null,
    categoryId: category?.id ?? null,
    merchant: output.merchant ?? guessMerchant(text),
    note: output.note ?? text.trim(),
    date,
    confidence,
    needsConfirmation: confidence < LOW_CONFIDENCE_THRESHOLD || !category,
    origin: "ai",
    rawInput: text.trim(),
  };
}

export function receiptFromAi(
  output: ReceiptAiOutput,
  today: string = toDateInputValue(),
): ReceiptDraft {
  const date = output.date && isValidDateInput(output.date) ? output.date : today;
  return {
    store: output.store,
    date,
    total: output.total,
    items: output.items.map((item) => ({ name: item.name, amount: item.amount })),
    confidence: output.confidence,
    needsConfirmation: output.confidence < LOW_CONFIDENCE_THRESHOLD || output.total == null,
  };
}

/** Rangkum item struk jadi satu catatan pendek (maks 200 karakter). */
export function receiptItemsToNote(items: { name: string; amount: number | null }[]): string {
  if (items.length === 0) return "";
  return items
    .map((item) => item.name)
    .join(", ")
    .slice(0, 200);
}
