import { prisma } from '../../src/lib/prisma';
import { getUserFromRequest, publicUser } from '../../src/lib/auth';

const PACKAGES = new Set(['pro', 'sprint']);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = await getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Silakan masuk untuk berlangganan.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Data paket tidak valid.' });
  }

  const { paket } = body;
  if (typeof paket !== 'string' || !PACKAGES.has(paket)) {
    return res.status(400).json({ error: 'Paket tidak valid.' });
  }

  try {
    const planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { plan: paket, planExpiresAt },
      select: {
        id: true,
        email: true,
        name: true,
        plan: true,
        planExpiresAt: true,
      },
    });

    const payload = publicUser(updated);

    return res.status(200).json({
      success: true,
      ...payload,
      user: payload,
      plan: payload.plan,
      planExpiresAt: payload.planExpiresAt,
    });
  } catch (error) {
    console.error('POST /api/subscribe failed:', error);
    return res.status(500).json({ error: 'Gagal memproses langganan.' });
  }
}