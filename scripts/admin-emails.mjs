#!/usr/bin/env node
/**
 * Isi ADMIN_EMAILS di .dev.vars.
 *
 *   node scripts/admin-emails.mjs admin@contoh.com admin2@contoh.com
 *
 * Email di-trim, dijadikan huruf kecil, dan duplikat dibuang. Skrip hanya
 * mencetak jumlah alamat — daftar email tidak ditampilkan di layar.
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { setDevVar } from "./dev-vars.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const EMAIL_PATTERN = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

const raw = process.argv.slice(2).join(",");
const emails = [];
for (const part of raw.split(",")) {
  const email = part.trim().toLowerCase();
  if (!email) continue;
  if (!EMAIL_PATTERN.test(email)) {
    console.error(`Ditolak: "${part.trim()}" bukan alamat email yang sah.`);
    process.exit(1);
  }
  if (!emails.includes(email)) emails.push(email);
}

if (emails.length === 0) {
  console.error("Pakai: node scripts/admin-emails.mjs <email-admin> [email-admin-lain ...]");
  process.exit(1);
}

setDevVar(resolve(REPO_ROOT, ".dev.vars"), "ADMIN_EMAILS", emails.join(","));
console.log(`ADMIN_EMAILS ditulis ke .dev.vars (${emails.length} alamat).`);
