/**
 * Tipe bersama modul usaha.
 * Semua nilai uang Int rupiah. Tidak ada state tersimpan untuk status:
 * status pembayaran dan stok dihitung dari data mentah.
 */

export type UserMode = "mahasiswa" | "pedagang";

export type BusinessType = "warung" | "laundry" | "makanan" | "lainnya";

export type ProductKind = "product" | "service" | "menu";

export type SalePaymentMethod = "cash" | "qris" | "transfer" | "kasbon";

export type SaleStatus = "paid" | "partial" | "unpaid" | "cancelled";

export type OrderStatus = "received" | "processing" | "ready" | "picked";

export type StockReason = "sale" | "cancel" | "restock" | "adjust" | "waste";

export type DiscountType = "rp" | "percent";

/** Baris keranjang sebelum disimpan. */
export type SaleLineInput = {
  productId?: string | null;
  name: string;
  unit?: string;
  qty: number;
  price: number;
  cost?: number;
};

/** Baris nota tersimpan (harga & HPP sudah snapshot). */
export type SaleItemLike = {
  name: string;
  unit?: string;
  qty: number;
  price: number;
  cost: number;
  total: number;
};

export type SaleLike = {
  id: string;
  code?: string;
  date: Date;
  status: string;
  total: number;
  costTotal: number;
  paidAmount: number;
  paymentMethod?: string;
  customerName?: string | null;
  items: SaleItemLike[];
};

export type ExpenseLike = {
  category: string;
  amount: number;
  date: Date;
};

export type StockMovementLike = {
  productId: string;
  delta: number;
  reason: string;
  refId?: string;
};
