import { withPrisma } from '../../../src/lib/prisma';
import { getUserFromRequest } from '../../../src/lib/auth';
import { isAdmin } from '../../../src/lib/admin';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withPrisma(async (prisma) => {
    const user = await getUserFromRequest(req, prisma);

    if (!user) {
      return res.status(401).json({ error: 'Silakan masuk.' });
    }

    if (!isAdmin(user)) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    try {
    const includeUser = {
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    };

    const claimed = await prisma.order.findMany({
      where: { status: 'claimed' },
      orderBy: { createdAt: 'desc' },
      include: includeUser,
    });

    const pending = await prisma.order.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'desc' },
      include: includeUser,
    });

    const processed = await prisma.order.findMany({
      where: { status: { in: ['paid', 'rejected'] } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: includeUser,
    });

    const orders = [...claimed, ...pending, ...processed].map((order) => ({
      ...order,
      name: order.user?.name,
      email: order.user?.email,
    }));

    return res.status(200).json({ orders });
  } catch (error) {
    console.error('GET /api/admin/orders failed:', error.message);
    return res.status(500).json({ error: 'Gagal memuat pesanan.' });
  }
  });
}