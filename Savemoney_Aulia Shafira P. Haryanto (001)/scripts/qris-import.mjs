#!/usr/bin/env node
/**
 * Impor QRIS statis GoPay Merchant dari gambar QR di luar repo.
 *
 *   node scripts/qris-import.mjs "C:/path/luar-repo/qris.png"
 *
 * Langkah:
 *   1. baca gambar PNG/JPEG (di luar repo) dan decode teks QR dengan jsQR
 *   2. validasi sebagai QRIS statis sah memakai src/lib/payments/qris.ts
 *   3. tulis QRIS_STATIC ke .dev.vars dan .qris-static.txt (keduanya diabaikan git)
 *
 * Layar hanya menampilkan panjang teks dan 6 karakter pertama — payload tidak
 * pernah dicetak utuh.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import jpeg from "jpeg-js";
import jsQR from "jsqr";
import pngjs from "pngjs";

import { setDevVar } from "./dev-vars.mjs";
import { QrisValidationError, assertStaticQris } from "../src/lib/payments/qris.ts";

const { PNG } = pngjs;
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function decodeImage(buffer, label) {
  const isPng = buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  if (isPng) {
    const image = PNG.sync.read(buffer);
    return { width: image.width, height: image.height, data: image.data };
  }
  if (isJpeg) {
    const image = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true });
    return { width: image.width, height: image.height, data: image.data };
  }
  fail(`Format gambar ${label} tidak didukung. Pakai PNG atau JPEG.`);
  return null;
}

const args = process.argv.slice(2);
if (args.length !== 1) {
  fail("Pakai: node scripts/qris-import.mjs <path-gambar-QR-di-luar-repo>");
}

const imagePath = resolve(process.cwd(), args[0]);
const relToRepo = relative(REPO_ROOT, imagePath);
if (!relToRepo.startsWith("..") && !isAbsolute(relToRepo)) {
  fail("Gambar QR harus berada di luar folder repo (jangan menaruh data QRIS asli di dalam repo).");
}

let bytes;
try {
  bytes = readFileSync(imagePath);
} catch {
  fail("Gambar tidak bisa dibaca. Periksa path-nya.");
}

const image = decodeImage(bytes, args[0]);
const decoded = jsQR(new Uint8ClampedArray(image.data), image.width, image.height, {
  inversionAttempts: "attemptBoth",
});
if (!decoded || !decoded.data) {
  fail("Teks QR tidak terbaca dari gambar. Coba gambar yang lebih tajam/terang.");
}

const payload = decoded.data;
try {
  assertStaticQris(payload);
} catch (error) {
  if (error instanceof QrisValidationError) {
    fail(`QR tidak lolos validasi QRIS statis: ${error.code} — ${error.message}`);
  }
  throw error;
}

const devVarsPath = resolve(REPO_ROOT, ".dev.vars");
const payloadPath = resolve(REPO_ROOT, ".qris-static.txt");
setDevVar(devVarsPath, "QRIS_STATIC", payload);
writeFileSync(payloadPath, `${payload}\n`, "utf8");

console.log(`Teks QR terbaca: ${payload.length} karakter`);
console.log(`6 karakter pertama: ${payload.slice(0, 6)}`);
console.log("QRIS_STATIC ditulis ke .dev.vars dan .qris-static.txt (keduanya diabaikan git).");
