import { Hono } from 'hono';

export const health = (c: any) => {
  return c.json({
    status: 'ok',
    service: 'peluangku',
    timestamp: new Date().toISOString(),
  });
};
