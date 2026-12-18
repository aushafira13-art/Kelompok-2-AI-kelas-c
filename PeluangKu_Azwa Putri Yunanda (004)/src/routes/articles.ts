import { Hono } from 'hono';

/**
 * Fase 1: stub. Implementasi panduan peminatan (artikel) di Fase 2.
 */
export async function list(c: any) {
  return c.json({ ok: true, data: [] });
}
