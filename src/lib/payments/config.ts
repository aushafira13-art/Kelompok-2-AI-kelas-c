import "server-only";

/**
 * Konfigurasi pembayaran dari environment. Nilai rahasia (QRIS_STATIC,
 * ADMIN_EMAILS) tidak pernah ditulis di kode, log, atau pesan error; modul ini
 * hanya membaca `process.env` saat dipanggil.
 */

/** Rapikan satu email: trim + huruf kecil. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Urai daftar email admin dipisah koma: trim, huruf kecil, buang entri kosong
 * dan duplikat. Urutan kemunculan pertama dipertahankan.
 */
export function parseAdminEmails(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const email = normalizeEmail(part);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    result.push(email);
  }
  return result;
}

/** Apakah email termasuk admin (tanpa membedakan huruf besar/kecil). */
export function isAdminEmail(email: string | undefined | null, adminEmails: readonly string[]): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return adminEmails.some((admin) => normalizeEmail(admin) === normalized);
}

/** Daftar email admin dari `ADMIN_EMAILS`. Kosong berarti tidak ada admin. */
export function getAdminEmails(): string[] {
  return parseAdminEmails(process.env.ADMIN_EMAILS);
}

/**
 * Payload QRIS statis dari `QRIS_STATIC`. String kosong bila belum diisi;
 * pemanggil wajib memvalidasi lewat `assertStaticQris` sebelum dipakai.
 */
export function getQrisStatic(): string {
  return (process.env.QRIS_STATIC ?? "").trim();
}

export function isQrisConfigured(): boolean {
  return getQrisStatic().length > 0;
}
