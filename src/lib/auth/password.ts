import "server-only";
import bcrypt from "bcryptjs";

/**
 * Hash password memakai PBKDF2-HMAC-SHA256 dari WebCrypto.
 *
 * Alasan: bcryptjs murni JavaScript butuh ~130 ms CPU per hash/verify, jauh di
 * atas batas CPU Cloudflare Workers. PBKDF2 di WebCrypto berjalan native.
 *
 * Format: pbkdf2$<iterations>$<saltBase64>$<hashBase64>
 * Hash bcrypt lama ($2a$/$2b$/$2y$) tetap bisa diverifikasi dan otomatis
 * di-upgrade saat login berhasil.
 */
const ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;
const PREFIX = "pbkdf2";

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as unknown as BufferSource, iterations, hash: "SHA-256" },
    key,
    KEY_BITS,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, ITERATIONS);
  return `${PREFIX}$${ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const result = await verifyPasswordDetailed(password, hash);
  return result.valid;
}

/**
 * Verifikasi + sinyal apakah hash perlu ditulis ulang (mis. masih bcrypt).
 */
export async function verifyPasswordDetailed(
  password: string,
  hash: string,
): Promise<{ valid: boolean; needsRehash: boolean }> {
  try {
    if (hash.startsWith("$2")) {
      // Warisan bcrypt: lambat di Workers, jadi hanya dipakai sekali per user.
      const valid = await bcrypt.compare(password, hash);
      return { valid, needsRehash: valid };
    }

    const parts = hash.split("$");
    if (parts.length !== 4 || parts[0] !== PREFIX) return { valid: false, needsRehash: false };

    const iterations = Number(parts[1]);
    if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 2_000_000) {
      return { valid: false, needsRehash: false };
    }

    const salt = fromBase64(parts[2]);
    const expected = fromBase64(parts[3]);
    const actual = await derive(password, salt, iterations);
    const valid = timingSafeEqual(actual, expected);

    return { valid, needsRehash: valid && iterations !== ITERATIONS };
  } catch {
    return { valid: false, needsRehash: false };
  }
}
