import { withPrisma } from '../../src/lib/prisma';

const PACKAGES = new Set(['pro', 'sprint']);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withPrisma(async () =>
    res.status(410).json({
      error: 'Gunakan pembayaran lewat halaman bayar',
    }),
  );
}