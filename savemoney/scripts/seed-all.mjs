/**
 * Seed semua akun demo ke SQLite lokal (prisma/dev.db).
 *
 * Jalankan: npm run db:seed:all
 *
 * Lima akun, kata sandi sama `demo1234`:
 *   demo@savemoney.id     mahasiswa (data contoh lengkap)
 *   mahasiswa@savemoney.id mahasiswa (anggaran acara, split bill)
 *   warung@savemoney.id   pedagang warung
 *   laundry@savemoney.id  pedagang laundry
 *   makanan@savemoney.id  pedagang makanan (pre-order)
 *
 * Untuk D1 lokal gunakan `npm run db:seed:local` — perintah itu menjalankan
 * skrip ini lalu menyalin isi dev.db ke D1 lewat `scripts/dump-seed-sql.mjs`.
 */
import { spawnSync } from "node:child_process";

const ACCOUNTS = ["demo", "mahasiswa", "warung", "laundry", "makanan"];

for (const account of ACCOUNTS) {
  const result = spawnSync(
    process.execPath,
    ["--env-file=.env", "prisma/seed.mjs", `--akun=${account}`],
    { stdio: "inherit", env: process.env },
  );
  if (result.status !== 0) {
    console.error(`Seed akun "${account}" gagal (exit ${result.status}).`);
    process.exit(result.status ?? 1);
  }
}

console.log(`\nSelesai: ${ACCOUNTS.length} akun demo di prisma/dev.db.`);
