import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import { toDynamicQris } from '../services/qris';

interface Env {
  DB: D1Database;
  QRIS_STATIC?: string;
}

/**
 * Server-side package price configuration (IDR).
 * The client never sends the nominal; the server computes it from this map.
 * Perusahaan Basic/Boost are "Hubungi kami" -> no fixed QRIS amount.
 */
const PACKAGE_PRICES: Record<string, number> = {
  gratis: 0,
  lanjutan: 49000,
};

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const qris = new Hono<{ Bindings: Env }>();

// POST /api/qris/order  body: { paket }
// -> { orderId, amount, payload, expiresAt (15 menit) }
qris.post('/order', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { paket?: string } | null;
  const paket = body?.paket;
  if (!paket || typeof paket !== 'string') {
    return c.json({ error: 'Body harus berisi "paket".' }, 400);
  }
  if (!(paket in PACKAGE_PRICES)) {
    return c.json({ error: 'Paket tidak dikenali atau belum berharga QRIS (hubungi kami).' }, 400);
  }
  const staticPayload = c.env.QRIS_STATIC;
  if (!staticPayload) {
    return c.json({ error: 'QRIS_STATIC belum diatur di server (demo).' }, 503);
  }
  const amount = PACKAGE_PRICES[paket];
  if (amount === undefined) {
    return c.json({ error: 'Paket tidak dikenali.' }, 400);
  }
  const payload = toDynamicQris(staticPayload, amount);
  const orderId = newId('ord-qris');
  const created_at = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const db = c.env.DB as D1Database;
  await db.prepare('INSERT INTO orders (id, plan, amount, status, provider, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(orderId, paket, amount, 'pending', 'qris', created_at)
    .run();
  return c.json({ orderId, amount, payload, expiresAt }, 201);
});

// POST /api/qris/order/:id/claim
// -> { orderId, status }
qris.post('/order/:id/claim', async (c) => {
  const orderId = c.req.param('id');
  const db = c.env.DB as D1Database;
  const res = await db.prepare('UPDATE orders SET status = ? WHERE id = ?').bind('menunggu_verifikasi', orderId).run();
  if (!res || (res as any).meta?.changes === 0) {
    return c.json({ error: 'Order tidak ditemukan.' }, 404);
  }
  return c.json({ orderId, status: 'menunggu_verifikasi' });
});

// GET /api/qris/order/:id
// -> order (incl. status)
qris.get('/order/:id', async (c) => {
  const orderId = c.req.param('id');
  const db = c.env.DB as D1Database;
  const row = await db.prepare('SELECT id, plan, amount, status, provider, created_at, paid_at FROM orders WHERE id = ?')
    .bind(orderId)
    .first();
  if (!row) {
    return c.json({ error: 'Order tidak ditemukan.' }, 404);
  }
  return c.json(row);
});