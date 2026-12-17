/**
 * Ubah isi SQLite lokal (prisma/dev.db) menjadi skrip SQL untuk D1 lokal.
 *
 * Jalankan: npm run db:seed:local
 *
 * Alurnya: `scripts/seed-all.mjs` mengisi dev.db lewat Prisma, lalu skrip ini
 * menyalin seluruh baris ke `.wrangler/seed-demo.sql`, lalu wrangler
 * menerapkannya ke D1 lokal. Tidak ada koneksi ke Cloudflare.
 */
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const dbPath = path.resolve("prisma/dev.db");
const outPath = path.resolve(".wrangler/seed-demo.sql");

const db = new DatabaseSync(dbPath, { readOnly: true });

const tables = db
  .prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma%' ORDER BY rowid",
  )
  .all()
  .map((row) => row.name);

const quote = (value) => {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) {
    return `X'${Buffer.from(value).toString("hex")}'`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
};

// D1 menolak BEGIN/COMMIT dari file SQL (transaksi harus lewat Durable Object),
// jadi perintah dijalankan berurutan. Baris dihapus dari anak ke induk supaya
// foreign key tidak dilanggar.
const lines = [
  "-- Seed demo D1 lokal. Dibuat otomatis oleh scripts/dump-seed-sql.mjs.",
  "-- Isinya: hapus semua baris, lalu salin data dari prisma/dev.db.",
];

let rowCount = 0;
for (const table of [...tables].reverse()) {
  lines.push(`DELETE FROM "${table}";`);
}

for (const table of tables) {
  const columns = db.prepare(`PRAGMA table_info("${table}")`).all().map((col) => col.name);
  const columnList = columns.map((col) => `"${col}"`).join(", ");
  const rows = db.prepare(`SELECT * FROM "${table}"`).all();
  for (const row of rows) {
    const values = columns.map((col) => quote(row[col])).join(", ");
    lines.push(`INSERT INTO "${table}" (${columnList}) VALUES (${values});`);
  }
  rowCount += rows.length;
  console.log(`${table}: ${rows.length} baris`);
}

lines.push("");

mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, lines.join("\n"), "utf8");

console.log(`\n${rowCount} baris dari ${tables.length} tabel → ${path.relative(process.cwd(), outPath)}`);
