import { D1Database } from '@cloudflare/workers-types';

export interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  AUTH_PBKDF2_ITERATIONS?: number;
}

/** Hanya mengembalikan binding D1. Migrasi + seed dijalankan via CLI (satu kali), bukan di Worker. */
export function getDb(env: Env): D1Database {
  return env.DB;
}
