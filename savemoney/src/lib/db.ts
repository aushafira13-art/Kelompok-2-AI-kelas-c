import "server-only";
import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Klien Prisma untuk Cloudflare D1.
 *
 * Binding `DB` hanya ada di dalam request Worker, jadi klien dibuat malas
 * (lazy) pada akses properti pertama dan di-cache per isolate. Semua pemanggil
 * tetap memakai `prisma.user.findMany(...)` seperti sebelumnya.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Tipe binding D1 diambil dari parameter konstruktor adapter, bukan nama global
 * `D1Database`. Dengan begitu `tsc` tidak bergantung pada `cloudflare-env.d.ts`
 * hasil `wrangler types` yang tidak ikut di-commit.
 */
type D1Binding = ConstructorParameters<typeof PrismaD1>[0];

function createClient(): PrismaClient {
  const { env } = getCloudflareContext();
  const d1 = (env as unknown as { DB?: D1Binding }).DB;
  if (!d1) {
    throw new Error(
      "Binding D1 `DB` tidak ditemukan. Jalankan lewat `npm run preview` (wrangler), bukan `next dev`.",
    );
  }

  return new PrismaClient({
    adapter: new PrismaD1(d1),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient();
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient() as unknown as Record<PropertyKey, unknown>;
    const value = client[property];
    return typeof value === "function" ? value.bind(client) : value;
  },
  has(_target, property) {
    return property in (getClient() as unknown as object);
  },
});
