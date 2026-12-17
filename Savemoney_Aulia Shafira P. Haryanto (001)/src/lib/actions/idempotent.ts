/**
 * Pembantu urutan tulis yang aman diulang untuk D1.
 *
 * D1 tidak mendukung transaksi interaktif: `prisma.$transaction` dijalankan
 * sebagai query terpisah tanpa jaminan all-or-nothing. Karena itu setiap
 * rangkaian tulis disusun supaya (a) idempoten bila form dikirim ulang dan
 * (b) menulis data baru lebih dulu, baru menghapus data lama, sehingga
 * kegagalan di tengah tidak pernah menghilangkan data yang masih dipakai.
 *
 * Semua fungsi di sini murni (tanpa Prisma) agar bisa diuji vitest.
 */

export type BudgetEntry = { categoryId: string; amount: number };

export type BudgetWritePlan = {
  /** Anggaran yang harus ditulis/diperbarui (amount > 0). */
  upserts: BudgetEntry[];
  /** Kategori yang anggarannya dihapus (amount 0 atau kosong). */
  deletes: string[];
};

/**
 * Pisahkan entri anggaran menjadi tulisan dan penghapusan.
 *
 * Urutan pemakaian: `upserts` dijalankan dulu, `deletes` sesudahnya. Bila
 * proses berhenti setelah upsert, anggaran lama masih ada (tidak ada data
 * hilang); kirim ulang form akan menyelesaikannya.
 */
export function planBudgetWrites(entries: readonly BudgetEntry[]): BudgetWritePlan {
  const upserts: BudgetEntry[] = [];
  const deletes: string[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (!entry.categoryId || seen.has(entry.categoryId)) continue;
    seen.add(entry.categoryId);

    const amount = Number.isFinite(entry.amount) ? Math.max(0, Math.trunc(entry.amount)) : 0;
    if (amount > 0) upserts.push({ categoryId: entry.categoryId, amount });
    else deletes.push(entry.categoryId);
  }

  return { upserts, deletes };
}

/**
 * Pemasukan "Uang saku" bulan ini hanya dibuat bila belum ada dan nominalnya
 * lebih dari nol. Mengembalikan `false` berarti tidak ada tulisan baru —
 * aman dipanggil berkali-kali.
 */
export function shouldCreateAllowance(existingId: string | null, monthlyIncome: number): boolean {
  return !existingId && monthlyIncome > 0;
}

/**
 * Apakah nilai pemasukan perlu diperbarui. Dipakai agar pengiriman ulang form
 * tidak menulis baris yang sama tanpa perubahan.
 */
export function shouldUpdateAllowance(existingAmount: number | null, monthlyIncome: number): boolean {
  if (monthlyIncome <= 0) return false;
  return existingAmount !== monthlyIncome;
}
