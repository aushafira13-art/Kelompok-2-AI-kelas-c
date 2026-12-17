/**
 * Batas paket Gratis yang berupa angka. Dipisah dari modul server supaya bisa
 * dipakai komponen klien dan diuji tanpa database.
 */
export const FREE_ACTIVE_PRODUCT_LIMIT = 20;

/** Jumlah produk aktif yang boleh dimiliki: 20 untuk Gratis, tanpa batas untuk Pro. */
export function activeProductLimit(pro: boolean): number {
  return pro ? Number.POSITIVE_INFINITY : FREE_ACTIVE_PRODUCT_LIMIT;
}

/**
 * Apakah produk masih boleh diaktifkan/dibuat? `otherActiveCount` adalah jumlah
 * produk aktif lain milik pengguna (tanpa produk yang sedang diubah).
 */
export function canActivateProduct(pro: boolean, otherActiveCount: number): boolean {
  if (pro) return true;
  return otherActiveCount < FREE_ACTIVE_PRODUCT_LIMIT;
}
