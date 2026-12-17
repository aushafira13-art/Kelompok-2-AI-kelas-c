import { PrismaClient } from "@prisma/client";

/**
 * Klien Prisma SQLite untuk tes integrasi yang berjalan di Node.
 *
 * Aplikasi memakai D1 (`src/lib/db.ts`), tetapi tes integrasi butuh database
 * nyata di mesin lokal. Tes yang memakai klien ini men-`vi.mock("@/lib/db")`
 * supaya aksi server menulis ke SQLite, bukan ke binding D1.
 *
 * Siapkan sekali: `npx prisma db push && npm run db:seed`.
 */
export const sqlitePrisma = new PrismaClient();
