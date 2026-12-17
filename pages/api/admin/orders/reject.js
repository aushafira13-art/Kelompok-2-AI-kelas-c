import { withPrisma } from '../../../../src/lib/prisma';
import { getUserFromRequest } from '../../../../src/lib/auth';
import { isAdmin } from '../../../../src/lib/admin';

function publicOrder(order) {
  return {
    id: order.id,
    code: order.code,
    paket: order.paket,
    baseAmount: order.baseAmount,
    uniqueCode: order.uniqueCode,
    total: order.total,
    status: order.status,
    payerNote: order.payerNote,
    expiresAt: order.expiresAt,
    claimedAt: order.claimedAt,
    paidAt: order.paidAt,
    confirmedBy: order.confirmedBy,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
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

    const body = req.body;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Data pesanan tidak valid.' });
  }

  const code =
    typeof body.code === 'string'
      ? body.code.trim()
      : typeof body.orderCode === 'string'
        ? body.orderCode.trim()
        : '';

  if (!code) {
    return res.status(400).json({ error: 'Kode pesanan tidak valid.' });
  }

  try {
    const order = await prisma.order.findUnique({
      where: { code },
      select: {
        id: true,
        code: true,
        paket: true,
        baseAmount: true,
        uniqueCode: true,
        total: true,
        status: true,
        payerNote: true,
        expiresAt: true,
        claimedAt: true,
        paidAt: true,
        confirmedBy: true,
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }

    if (order.status === 'rejected') {
      return res.status(200).json({ success: true, order: publicOrder(order) });
    }

    if (order.status !== 'pending' && order.status !== 'claimed') {
      return res.status(409).json({ error: 'Status pesanan tidak valid.' });
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status: 'rejected' },
      select: {
        id: true,
        code: true,
        paket: true,
        baseAmount: true,
        uniqueCode: true,
        total: true,
        status: true,
        payerNote: true,
        expiresAt: true,
        claimedAt: true,
        paidAt: true,
        confirmedBy: true,
      },
    });

    return res.status(200).json({ success: true, order: publicOrder(updated) });
  } catch (error) {
    console.error('POST /api/admin/orders/reject failed:', error.message);
    return res.status(500).json({ error: 'Gagal menolak pesanan.' });
  }
  });
}