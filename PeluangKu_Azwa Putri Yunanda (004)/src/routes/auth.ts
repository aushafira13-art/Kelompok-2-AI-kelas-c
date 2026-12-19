import { Hono } from 'hono';

export const auth = {
  register: async (c: any) => {
    return c.json({ ok: true, message: 'register stub (Fase 2)' });
  },
  login: async (c: any) => {
    return c.json({ ok: true, message: 'login stub (Fase 2)' });
  },
};
