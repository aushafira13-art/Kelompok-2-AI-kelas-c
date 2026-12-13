import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';

neonConfig.fetchConnectionCache = true;

export function hasDatabaseEnv() {
  const missing = ['DATABASE_URL'].filter((name) => !process.env[name]);
  missing.forEach((name) => console.error(`Env kurang: ${name}`));
  return missing.length === 0;
}

const globalForPrisma = globalThis;

const adapter =
  globalForPrisma.prismaAdapter ||
  new PrismaNeon({ connectionString: process.env.DATABASE_URL });

export const prisma = globalForPrisma.prisma || new PrismaClient({ adapter });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaAdapter = adapter;
}