import { z } from "zod";
import { normalizeWhatsApp } from "@/lib/splitbill/share";

const trimmed = z.string().trim();
const requiredText = (label: string, max = 80) =>
  trimmed.min(1, `${label} wajib diisi`).max(max, `${label} terlalu panjang`);
const optionalText = (max = 200) =>
  trimmed.max(max, `Maksimal ${max} karakter`).optional().transform((value) => value ?? "");
const amount = z.coerce.number().int("Harus bilangan bulat").min(0, "Tidak boleh negatif").max(1_000_000_000);
const positiveAmount = z.coerce.number().int("Harus bilangan bulat").min(1, "Harus lebih dari 0").max(1_000_000_000);
const quantity = z.coerce.number().int("Jumlah harus bulat").min(1, "Minimal 1").max(100_000);

export const userModeSchema = z.enum(["mahasiswa", "pedagang"]);
export const businessTypeSchema = z.enum(["warung", "laundry", "makanan", "lainnya"]);
export const productKindSchema = z.enum(["product", "service", "menu"]);
export const paymentMethodSchema = z.enum(["cash", "qris", "transfer", "kasbon"]);
export const orderStatusSchema = z.enum(["received", "processing", "ready", "picked"]);
export const discountTypeSchema = z.enum(["rp", "percent"]);

export const businessProfileSchema = z.object({
  name: requiredText("Nama usaha", 80),
  contact: optionalText(40),
  address: optionalText(200),
  bankName: optionalText(40),
  accountNumber: optionalText(40),
  accountHolder: optionalText(80),
  qrisLabel: optionalText(120),
});

export const productSchema = z.object({
  name: requiredText("Nama", 80),
  kind: productKindSchema.default("product"),
  price: amount,
  cost: amount.default(0),
  unit: requiredText("Satuan", 20).default("pcs"),
  trackStock: z.coerce.boolean().default(false),
  minStock: amount.default(0),
});

export const customerSchema = z.object({
  name: requiredText("Nama pelanggan", 80),
  phone: trimmed
    .max(30)
    .optional()
    .transform((value) => (value ? normalizeWhatsApp(value) ?? "" : "")),
  note: optionalText(200),
});

export const saleItemSchema = z.object({
  productId: trimmed.optional().transform((value) => value ?? null),
  name: requiredText("Nama item", 80),
  unit: optionalText(20),
  qty: quantity,
  price: amount,
  cost: amount.default(0),
});

export const saleSchema = z.object({
  clientKey: trimmed.min(8, "Kunci transaksi tidak valid").max(64),
  customerId: trimmed.optional().transform((value) => value ?? null),
  customerName: optionalText(80),
  items: z.array(saleItemSchema).min(1, "Keranjang masih kosong").max(100),
  discountType: discountTypeSchema.default("rp"),
  discountValue: amount.default(0),
  paymentMethod: paymentMethodSchema.default("cash"),
  paidAmount: amount.default(0),
  note: optionalText(200),
  /** Laundry: estimasi selesai (ISO date string). */
  dueAt: trimmed.optional().transform((value) => value ?? null),
});

export const salePaymentSchema = z.object({
  saleId: requiredText("Nota", 40),
  amount: positiveAmount,
  method: z.enum(["cash", "qris", "transfer"]).default("cash"),
  note: optionalText(120),
});

export const expenseSchema = z.object({
  category: requiredText("Kategori", 40),
  amount: positiveAmount,
  date: trimmed.optional().transform((value) => value ?? ""),
  note: optionalText(200),
});

export const restockSchema = z.object({
  productId: requiredText("Barang", 40),
  qty: quantity,
  unitCost: amount,
  note: optionalText(200),
});

export const stockAdjustSchema = z.object({
  productId: requiredText("Barang", 40),
  delta: z.coerce.number().int().min(-100_000).max(100_000),
  note: optionalText(200),
});

export const cashCloseSchema = z.object({
  countedCash: amount,
  note: optionalText(200),
});

export const cancelSaleSchema = z.object({
  saleId: requiredText("Nota", 40),
  reason: optionalText(200),
});

export const orderItemSchema = z.object({
  productId: requiredText("Item", 40),
  qty: quantity,
});

/** Pre-order makanan/lainnya. Pelanggan boleh dipilih atau ditulis manual. */
export const orderSchema = z
  .object({
    customerId: trimmed.optional().transform((value) => value ?? null),
    customerName: optionalText(80),
    customerPhone: trimmed
      .max(30)
      .optional()
      .transform((value) => (value ? normalizeWhatsApp(value) ?? "" : "")),
    pickupAt: trimmed.min(1, "Tanggal ambil/kirim wajib diisi"),
    deliveryType: z.enum(["pickup", "delivery"]).default("pickup"),
    items: z.array(orderItemSchema).min(1, "Pesanan masih kosong").max(50),
    dpAmount: amount.default(0),
    dpMethod: z.enum(["cash", "qris", "transfer"]).default("cash"),
    note: optionalText(200),
  })
  .refine((value) => Boolean(value.customerId) || value.customerName.length > 0, {
    message: "Nama pelanggan wajib diisi",
    path: ["customerName"],
  });

export const orderStatusSchemaUpdate = z.object({
  orderId: requiredText("Pesanan", 40),
  status: z.enum(["baru", "diproses", "siap", "selesai", "batal"]),
  reason: optionalText(200),
});

export const modeSchema = z.object({
  mode: userModeSchema,
  businessType: businessTypeSchema,
  showPersonalTools: z.coerce.boolean().default(true),
});

export type BusinessProfileInput = z.infer<typeof businessProfileSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type SaleInput = z.infer<typeof saleSchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type CashCloseInput = z.infer<typeof cashCloseSchema>;
