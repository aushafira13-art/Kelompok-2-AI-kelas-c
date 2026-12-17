import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { PrismaClient } from "@prisma/client";

/**
 * Database SQLite sementara berisi skema penuh (migrasi 0001 + 0002 + 0003) untuk tes
 * integrasi langganan. Tidak menyentuh database dev maupun D1.
 */
const workDir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "savemoney-sub-"));
const dbPath = join(workDir, "test.db");

const raw = new DatabaseSync(dbPath);
try {
  for (const file of ["0001_init.sql", "0002_langganan.sql", "0003_admin.sql", "0004_paket.sql"]) {
    raw.exec(readFileSync(resolve(process.cwd(), "migrations", file), "utf8"));
  }
} finally {
  raw.close();
}

export const paymentPrisma = new PrismaClient({
  datasourceUrl: `file:${dbPath.replace(/\\/g, "/")}`,
});

export async function cleanupPaymentDb(): Promise<void> {
  await paymentPrisma.$disconnect();
  rmSync(workDir, { recursive: true, force: true });
}
