/**
 * Parser & penulis payload QRIS (EMVCo Merchant-Presented QR).
 *
 * Fungsi murni tanpa Prisma, tanpa Node API, dan tanpa `server-only`, supaya
 * bisa dipakai di server action, route, maupun skrip Node (`scripts/qris-import.mjs`).
 *
 * Bentuk payload: rangkaian TLV (tag 2 digit, panjang 2 digit, nilai).
 * CRC16-CCITT (poly 0x1021, init 0xFFFF) dihitung atas seluruh payload
 * termasuk "6304", lalu 4 digit heksadesimal huruf besar ditulis di tag 63.
 */

export class QrisValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "QrisValidationError";
    this.code = code;
  }
}

export type QrisTlv = {
  tag: string;
  value: string;
};

/** Tag wajib untuk QRIS statis yang sah. */
const REQUIRED_STATIC_TAGS = ["00", "01", "52", "53", "58", "59", "60", "63"] as const;

/** Tag 63 = CRC, panjangnya selalu 4. */
const CRC_TAG = "63";
const CRC_LENGTH = 4;

/** Nominal QRIS: rupiah bulat, tanpa desimal, maksimal 7 digit. */
export const MIN_QRIS_AMOUNT = 1;
export const MAX_QRIS_AMOUNT = 9_999_999;

/** CRC16-CCITT (poly 0x1021, init 0xFFFF, tanpa refleksi, xorout 0). */
export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function isTwoDigits(value: string): boolean {
  return /^\d{2}$/.test(value);
}

/**
 * Urai payload menjadi daftar TLV. Melempar `QrisValidationError` bila
 * strukturnya rusak (panjang tidak cocok, sisa karakter, tag ganda/tidak urut).
 */
export function parseTlv(payload: string): QrisTlv[] {
  if (typeof payload !== "string" || payload.length === 0) {
    throw new QrisValidationError("EMPTY", "Payload QRIS kosong.");
  }
  // Payload QRIS selalu ASCII cetak; karakter lain menandakan data rusak/salah baca.
  if (!/^[\x20-\x7e]+$/.test(payload)) {
    throw new QrisValidationError("NOT_ASCII", "Payload QRIS berisi karakter yang tidak sah.");
  }

  const entries: QrisTlv[] = [];
  let cursor = 0;
  while (cursor < payload.length) {
    if (cursor + 4 > payload.length) {
      throw new QrisValidationError("TRUNCATED", "Struktur TLV terpotong.");
    }
    const tag = payload.slice(cursor, cursor + 2);
    const lengthText = payload.slice(cursor + 2, cursor + 4);
    if (!isTwoDigits(tag) || !isTwoDigits(lengthText)) {
      throw new QrisValidationError("BAD_HEADER", `Tag/panjang TLV tidak sah di posisi ${cursor}.`);
    }
    const length = Number(lengthText);
    const start = cursor + 4;
    const end = start + length;
    if (end > payload.length) {
      throw new QrisValidationError("TRUNCATED", `Nilai tag ${tag} melebihi panjang payload.`);
    }
    entries.push({ tag, value: payload.slice(start, end) });
    cursor = end;
  }

  for (let i = 1; i < entries.length; i += 1) {
    const prev = Number(entries[i - 1].tag);
    const current = Number(entries[i].tag);
    if (current === prev) {
      throw new QrisValidationError("DUPLICATE_TAG", `Tag ${entries[i].tag} muncul lebih dari sekali.`);
    }
    if (current < prev) {
      throw new QrisValidationError("TAG_ORDER", `Urutan tag tidak naik di tag ${entries[i].tag}.`);
    }
  }

  return entries;
}

/** Tulis ulang daftar TLV menjadi payload. Panjang nilai harus 0..99 karakter. */
export function serializeTlv(entries: readonly QrisTlv[]): string {
  return entries
    .map(({ tag, value }) => {
      if (!isTwoDigits(tag)) {
        throw new QrisValidationError("BAD_TAG", `Tag tidak sah: ${tag}.`);
      }
      if (value.length > 99) {
        throw new QrisValidationError("VALUE_TOO_LONG", `Nilai tag ${tag} melebihi 99 karakter.`);
      }
      return `${tag}${String(value.length).padStart(2, "0")}${value}`;
    })
    .join("");
}

/** Bagian payload sebelum CRC: semua tag sampai sebelum "6304". */
function payloadWithoutCrc(entries: readonly QrisTlv[]): string {
  const withoutCrc = entries.filter((entry) => entry.tag !== CRC_TAG);
  return serializeTlv(withoutCrc) + CRC_TAG + "04";
}

function findTag(entries: readonly QrisTlv[], tag: string): string | undefined {
  return entries.find((entry) => entry.tag === tag)?.value;
}

/** Apakah CRC tag 63 cocok dengan isi payload. */
export function isCrcValid(payload: string): boolean {
  let entries: QrisTlv[];
  try {
    entries = parseTlv(payload);
  } catch {
    return false;
  }
  const crc = findTag(entries, CRC_TAG);
  if (crc === undefined || crc.length !== CRC_LENGTH || entries[entries.length - 1]?.tag !== CRC_TAG) {
    return false;
  }
  if (!/^[0-9A-Fa-f]{4}$/.test(crc)) return false;
  return crc16Ccitt(payloadWithoutCrc(entries)) === crc.toUpperCase();
}

/**
 * Periksa payload: sah atau tidak, statis atau dinamis, dan nominalnya bila ada.
 * Tidak pernah melempar — dipakai untuk laporan/validasi UI dan skrip.
 */
export type QrisInspection =
  | { valid: true; kind: "static" | "dynamic"; crcValid: true; amountRupiah: number | null }
  | { valid: false; kind: "invalid"; reason: string; code: string };

export function inspectQris(payload: string): QrisInspection {
  try {
    assertValidQris(payload);
  } catch (error) {
    if (error instanceof QrisValidationError) {
      return { valid: false, kind: "invalid", reason: error.message, code: error.code };
    }
    throw error;
  }
  const entries = parseTlv(payload);
  const amountText = findTag(entries, "54");
  const method = findTag(entries, "01");
  if (method === "11" && amountText !== undefined) {
    return {
      valid: false,
      kind: "invalid",
      reason: "QRIS statis tidak boleh memuat tag 54 (nominal).",
      code: "HAS_AMOUNT",
    };
  }
  const amountRupiah = amountText ? Number(amountText) : null;
  return {
    valid: true,
    kind: method === "12" ? "dynamic" : "static",
    crcValid: true,
    amountRupiah,
  };
}

/** Validasi umum payload QRIS (statis maupun dinamis). Melempar bila tidak sah. */
function assertValidQris(payload: string): QrisTlv[] {
  const entries = parseTlv(payload);

  if (findTag(entries, "00") !== "01") {
    throw new QrisValidationError("BAD_VERSION", "Tag 00 harus bernilai 01.");
  }
  if (entries[entries.length - 1]?.tag !== CRC_TAG) {
    throw new QrisValidationError("CRC_NOT_LAST", "Tag 63 (CRC) harus menjadi tag terakhir.");
  }
  if (!isCrcValid(payload)) {
    throw new QrisValidationError("CRC_MISMATCH", "CRC tag 63 tidak cocok dengan isi payload.");
  }
  const method = findTag(entries, "01");
  if (method !== "11" && method !== "12") {
    throw new QrisValidationError("BAD_METHOD", "Tag 01 harus 11 (statis) atau 12 (dinamis).");
  }
  for (const tag of REQUIRED_STATIC_TAGS) {
    if (tag === "01" || tag === "63") continue;
    if (findTag(entries, tag) === undefined) {
      throw new QrisValidationError("MISSING_TAG", `Tag wajib ${tag} tidak ditemukan.`);
    }
  }
  if (findTag(entries, "53") !== "360") {
    throw new QrisValidationError("BAD_CURRENCY", "Mata uang QRIS harus 360 (IDR).");
  }
  if (findTag(entries, "58") !== "ID") {
    throw new QrisValidationError("BAD_COUNTRY", "Negara QRIS harus ID.");
  }
  return entries;
}

/**
 * Pastikan payload adalah QRIS **statis** yang sah: CRC benar, tag 01 = 11,
 * tanpa tag 54 (nominal). Melempar `QrisValidationError` bila tidak.
 */
export function assertStaticQris(payload: string): void {
  const entries = assertValidQris(payload);
  if (findTag(entries, "01") !== "11") {
    throw new QrisValidationError("NOT_STATIC", "QRIS ini dinamis (tag 01 = 12), bukan statis.");
  }
  if (findTag(entries, "54") !== undefined) {
    throw new QrisValidationError("HAS_AMOUNT", "QRIS statis tidak boleh memuat tag 54 (nominal).");
  }
}

export function isStaticQris(payload: string): boolean {
  try {
    assertStaticQris(payload);
    return true;
  } catch {
    return false;
  }
}

/** Ambil nominal (tag 54) dari payload QRIS; `null` bila tidak ada. */
export function readQrisAmount(payload: string): number | null {
  const text = findTag(parseTlv(payload), "54");
  if (text === undefined) return null;
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * Pasang nominal (tag 54) pada payload QRIS yang sah dan jadikan dinamis
 * (tag 01 = "12"). Tag 54 yang sudah ada diganti di posisinya; bila belum ada,
 * disisipkan sesuai urutan tag (setelah 53, sebelum 58). CRC dihitung ulang.
 *
 * Melempar `QrisValidationError` bila payload tidak sah atau nominal di luar batas.
 */
export function setQrisAmount(payload: string, amountRupiah: number): string {
  assertValidQris(payload);

  if (!Number.isInteger(amountRupiah)) {
    throw new QrisValidationError("BAD_AMOUNT", "Nominal QRIS harus bilangan bulat rupiah.");
  }
  if (amountRupiah < MIN_QRIS_AMOUNT || amountRupiah > MAX_QRIS_AMOUNT) {
    throw new QrisValidationError(
      "AMOUNT_RANGE",
      `Nominal QRIS harus antara ${MIN_QRIS_AMOUNT} dan ${MAX_QRIS_AMOUNT} rupiah.`,
    );
  }

  const entries = parseTlv(payload).filter((entry) => entry.tag !== CRC_TAG);
  const next: QrisTlv[] = [];
  let amountInserted = false;

  for (const entry of entries) {
    if (entry.tag === "01") {
      next.push({ tag: "01", value: "12" });
      continue;
    }
    if (entry.tag === "54") {
      next.push({ tag: "54", value: String(amountRupiah) });
      amountInserted = true;
      continue;
    }
    if (!amountInserted && Number(entry.tag) > 54) {
      next.push({ tag: "54", value: String(amountRupiah) });
      amountInserted = true;
    }
    next.push(entry);
  }
  if (!amountInserted) {
    next.push({ tag: "54", value: String(amountRupiah) });
  }

  next.sort((a, b) => Number(a.tag) - Number(b.tag));
  const body = payloadWithoutCrc(next);
  const result = `${body}${crc16Ccitt(body)}`;

  // Pastikan hasilnya benar-benar bisa dibaca ulang sebagai QRIS dinamis.
  const check = assertValidQris(result);
  if (findTag(check, "01") !== "12" || findTag(check, "54") !== String(amountRupiah)) {
    throw new QrisValidationError("ROUNDTRIP", "Hasil konversi QRIS dinamis gagal diverifikasi.");
  }
  return result;
}

/**
 * Ubah QRIS statis menjadi dinamis dengan nominal tertentu.
 *
 * Hanya menerima QRIS statis sah (tag 01 = 11, tanpa tag 54); payload dinamis
 * ditolak agar konversi tidak dijalankan dua kali pada data yang sama.
 */
export function toDynamicQris(staticPayload: string, amountRupiah: number): string {
  assertStaticQris(staticPayload);
  return setQrisAmount(staticPayload, amountRupiah);
}
