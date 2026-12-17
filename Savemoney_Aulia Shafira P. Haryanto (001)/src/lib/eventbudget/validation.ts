import { z } from "zod";

/** "1.500.000" / "Rp 25.000" / 25000 -> 25000. */
export const rupiahFromForm = z.preprocess(
  (value) => {
    if (typeof value === "number") return value;
    if (typeof value !== "string") return undefined;
    const digits = value.replace(/[^\d]/g, "");
    if (!digits) return 0;
    return Number(digits);
  },
  z
    .number({ error: "Nominal wajib diisi" })
    .int("Nominal harus bilangan bulat")
    .min(0, "Nominal tidak boleh negatif")
    .max(1_000_000_000, "Nominal terlalu besar"),
);

export const eventBudgetComponentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama komponen wajib diisi")
    .max(60, "Nama komponen maksimal 60 karakter"),
  kind: z.enum(["per_person", "fixed"], { error: "Jenis biaya tidak dikenal" }),
  amount: rupiahFromForm,
});

export const eventBudgetSchema = z.object({
  id: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  name: z
    .string()
    .trim()
    .min(2, "Nama acara minimal 2 karakter")
    .max(80, "Nama acara maksimal 80 karakter"),
  eventType: z
    .string()
    .trim()
    .min(2, "Jenis acara minimal 2 karakter")
    .max(60, "Jenis acara maksimal 60 karakter"),
  participants: z.coerce
    .number({ error: "Jumlah peserta harus angka" })
    .int("Jumlah peserta harus bilangan bulat")
    .min(0, "Jumlah peserta tidak boleh negatif")
    .max(100_000, "Jumlah peserta terlalu banyak"),
  reservePercent: z.coerce
    .number({ error: "Dana cadangan harus angka" })
    .int("Dana cadangan harus bilangan bulat")
    .min(0, "Dana cadangan minimal 0%")
    .max(100, "Dana cadangan maksimal 100%"),
  components: z
    .array(eventBudgetComponentSchema)
    .min(1, "Isi minimal satu komponen biaya")
    .max(30, "Komponen biaya maksimal 30 baris"),
});

export type EventBudgetInput = z.infer<typeof eventBudgetSchema>;

/** Komponen dikirim sebagai JSON dari form; rusak = array kosong, Zod yang menolak. */
export function parseComponentsJson(raw: FormDataEntryValue | null): unknown[] {
  if (typeof raw !== "string" || raw.trim().length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
