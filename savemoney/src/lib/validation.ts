import { z } from "zod";
import { fromDateInputValue, isValidDateInput } from "@/lib/date";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email wajib diisi")
  .max(160, "Email terlalu panjang")
  .email("Format email belum benar")
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(72, "Password maksimal 72 karakter");

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter")
      .max(60, "Nama maksimal 60 karakter"),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Ulangi password dulu"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Password belum sama",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi"),
});

export const onboardingSchema = z.object({
  monthlyIncome: z
    .number({ error: "Uang saku harus berupa angka" })
    .int("Nominal harus bilangan bulat")
    .min(0, "Nominal tidak boleh negatif")
    .max(1_000_000_000, "Nominal terlalu besar"),
  incomeDay: z
    .number({ error: "Tanggal masuk harus berupa angka" })
    .int()
    .min(1, "Tanggal minimal 1")
    .max(31, "Tanggal maksimal 31"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** FormData selalu string; rapikan "1.250.000" / "Rp 15.000" jadi angka. */
const amountFromForm = z.preprocess(
  (value) => {
    if (typeof value === "number") return value;
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    const negative = trimmed.startsWith("-");
    const digits = trimmed.replace(/[^\d]/g, "");
    if (!digits) return undefined;
    return negative ? -Number(digits) : Number(digits);
  },
  z
    .number({ error: "Nominal wajib diisi" })
    .int("Nominal harus bilangan bulat")
    .min(1, "Nominal minimal Rp1")
    .max(1_000_000_000, "Nominal terlalu besar"),
);

/** Anggaran kategori: kosong / 0 berarti tanpa anggaran. */
export const budgetAmountSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return undefined;
    const digits = value.replace(/[^\d]/g, "");
    if (!digits) return 0;
    return Number(digits);
  },
  z
    .number({ error: "Anggaran harus berupa angka" })
    .int("Anggaran harus bilangan bulat")
    .min(0, "Anggaran tidak boleh negatif")
    .max(1_000_000_000, "Anggaran terlalu besar"),
);

const nullableText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const transactionInputSchema = z.object({
  amount: amountFromForm,
  categoryId: z
    .string()
    .trim()
    .max(40, "Kategori tidak dikenal")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  date: z
    .string()
    .trim()
    .refine(isValidDateInput, "Tanggal belum benar")
    .refine(
      (value) => fromDateInputValue(value).getTime() <= Date.now() + 24 * 60 * 60 * 1000,
      "Tanggal tidak boleh jauh di masa depan",
    ),
  merchant: nullableText(80, "Merchant"),
  note: nullableText(200, "Catatan"),
  type: z.enum(["personal", "business"], { error: "Tipe harus pribadi atau usaha" }),
  source: z
    .enum(["manual", "quick", "voice", "receipt"], { error: "Sumber tidak dikenal" })
    .optional()
    .default("manual"),
  rawInput: nullableText(200, "Teks asli"),
  aiSuggestedCategoryId: z.string().trim().max(40).optional().default(""),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(40, "Nama kategori maksimal 40 karakter"),
  icon: z.string().trim().min(1, "Ikon wajib diisi").max(4, "Ikon maksimal 4 karakter"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Warna harus format #RRGGBB"),
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;

/** Ubah ZodError menjadi map field -> pesan pertama. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
