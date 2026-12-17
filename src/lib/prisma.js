import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { Pool, neonConfig } from '@neondatabase/serverless';

neonConfig.fetchConnectionCache = false;

export function hasDatabaseEnv() {
  const missing = ['DATABASE_URL'].filter((name) => !process.env[name]);
  missing.forEach((name) => console.error(`Env kurang: ${name}`));
  return missing.length === 0;
}

export function createPrismaClient() {
  if (!process.env.DATABASE_URL) {
    console.error('Env kurang: DATABASE_URL');
    throw new Error('Konfigurasi database tidak lengkap');
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaNeon(pool);
  const prisma = new PrismaClient({ adapter });

  return { prisma, pool };
}

export async function withPrisma(fn) {
  const { prisma, pool } = createPrismaClient();

  try {
    return await fn(prisma);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

let devClient = null;

export function getPrisma() {
  if (process.env.NODE_ENV === 'development') {
    if (!devClient) {
      const { prisma } = createPrismaClient();
      devClient = prisma;
    }
    return devClient;
  }

  const { prisma } = createPrismaClient();
  return prisma;
}
