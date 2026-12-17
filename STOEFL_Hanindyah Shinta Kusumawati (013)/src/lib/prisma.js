import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';

export function hasDatabaseEnv() {
  const missing = ['DATABASE_URL'].filter((name) => !process.env[name]);
  missing.forEach((name) => console.error(`Env kurang: ${name}`));
  return missing.length === 0;
}

export async function withPrisma(fn) {
  if (!process.env.DATABASE_URL) {
    console.error('Env kurang: DATABASE_URL');
    throw new Error('Konfigurasi database tidak lengkap');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    return await fn(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
