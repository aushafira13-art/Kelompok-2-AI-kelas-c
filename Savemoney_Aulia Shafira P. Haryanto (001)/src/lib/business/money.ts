import type { DiscountType, SaleLineInput, SaleStatus } from "./types";

/** Semua nominal rupiah bulat. */
export function roundRupiah(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function clampAmount(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Diskon dalam rupiah atau persen. Hasil tidak pernah melebihi subtotal
 * dan tidak pernah negatif, supaya total tidak jadi minus.
 */
export function computeDiscount(subtotal: number, type: DiscountType, value: number): number {
  const base = Math.max(0, roundRupiah(subtotal));
  if (base === 0) return 0;
  const safeValue = Math.max(0, Number.isFinite(value) ? value : 0);

  if (type === "percent") {
    const percent = clampAmount(safeValue, 0, 100);
    return clampAmount(roundRupiah((base * percent) / 100), 0, base);
  }
  return clampAmount(roundRupiah(safeValue), 0, base);
}

export type SaleTotals = {
  subtotal: number;
  discountAmount: number;
  total: number;
  costTotal: number;
  grossProfit: number;
  itemCount: number;
};

export type SaleLineComputed = SaleLineInput & {
  total: number;
  cost: number;
};

/** Hitung subtotal, diskon, total, dan HPP dari baris keranjang. */
export function computeSaleTotals(
  lines: SaleLineInput[],
  discount: { type: DiscountType; value: number } = { type: "rp", value: 0 },
): SaleTotals & { lines: SaleLineComputed[] } {
  const computed: SaleLineComputed[] = lines.map((line) => {
    const qty = Math.max(0, Math.trunc(line.qty));
    const price = Math.max(0, roundRupiah(line.price));
    const cost = Math.max(0, roundRupiah(line.cost ?? 0));
    return { ...line, qty, price, cost, total: qty * price };
  });

  const subtotal = computed.reduce((sum, line) => sum + line.total, 0);
  const costTotal = computed.reduce((sum, line) => sum + line.qty * line.cost, 0);
  const discountAmount = computeDiscount(subtotal, discount.type, discount.value);
  const total = Math.max(0, subtotal - discountAmount);

  return {
    lines: computed,
    subtotal,
    discountAmount,
    total,
    costTotal,
    grossProfit: total - costTotal,
    itemCount: computed.reduce((sum, line) => sum + line.qty, 0),
  };
}

/**
 * Status pembayaran dari nominal. Tidak disimpan sebagai sumber kebenaran:
 * selalu bisa dihitung ulang dari total dan jumlah yang sudah dibayar.
 */
export function paymentStatus(total: number, paid: number): Exclude<SaleStatus, "cancelled"> {
  const safeTotal = Math.max(0, roundRupiah(total));
  const safePaid = Math.max(0, roundRupiah(paid));
  if (safeTotal === 0) return "paid";
  if (safePaid >= safeTotal) return "paid";
  if (safePaid > 0) return "partial";
  return "unpaid";
}

export function remainingDue(total: number, paid: number): number {
  return Math.max(0, roundRupiah(total) - roundRupiah(paid));
}

/** Kembalian untuk pembayaran tunai. Tidak pernah negatif. */
export function changeDue(paid: number, total: number): number {
  return Math.max(0, roundRupiah(paid) - roundRupiah(total));
}

/**
 * Pilihan uang tunai cepat: uang pas, lalu pecahan di atas total.
 * Dibulatkan ke atas ke kelipatan 5.000 agar realistis.
 */
export function quickCashOptions(total: number, extra: number[] = [20_000, 50_000, 100_000]): number[] {
  const safeTotal = Math.max(0, roundRupiah(total));
  const rounded = Math.ceil(safeTotal / 5_000) * 5_000;
  const options = new Set<number>();
  if (safeTotal > 0) options.add(safeTotal);
  if (rounded > safeTotal) options.add(rounded);
  for (const value of extra) {
    if (value >= safeTotal) options.add(value);
  }
  return [...options].sort((a, b) => a - b);
}

/** Jumlah yang masih bisa dibayar (tidak boleh melebihi sisa). */
export function capPayment(amount: number, remaining: number): number {
  return clampAmount(roundRupiah(amount), 0, Math.max(0, roundRupiah(remaining)));
}
