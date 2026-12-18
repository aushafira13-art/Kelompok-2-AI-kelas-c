import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';

interface Env {
  DB: D1Database;
}

/** Return type of GET /api/health/db */
export interface DbCounts {
  companies: number;
  opportunities: number;
  articles: number;
}

/** GET /api/health/db
 *  Mengembalikan jumlah baris tabel companies, opportunities, dan articles
 *  dari D1 dalam bentuk JSON. Hanya data counts — tidak ada data lain.
 */
export const getDbCounts = async (c: any): Promise<Response> => {
  const db = c.env.DB as D1Database;

  // Use generic type on .all() so the result rows are strongly typed,
  // preventing "possibly undefined" errors downstream.
  const [companiesRes, opportunitiesRes, articlesRes] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS cnt FROM companies').all<{ cnt: number }>(),
    db.prepare('SELECT COUNT(*) AS cnt FROM opportunities').all<{ cnt: number }>(),
    db.prepare('SELECT COUNT(*) AS cnt FROM articles').all<{ cnt: number }>(),
  ]);

  type DbResult = { results: { cnt: number }[] } | null | undefined;

  const getCount = (res: DbResult): number => {
    return res?.results?.[0]?.cnt ?? 0;
  };

  return c.json({
    companies: getCount(companiesRes),
    opportunities: getCount(opportunitiesRes),
    articles: getCount(articlesRes),
  });
};
