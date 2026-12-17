import { prisma } from '../../../../src/lib/prisma';
import { getUserFromRequest } from '../../../../src/lib/auth';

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
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ error: 'Silakan masuk.' });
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

  const orderId = Number.isInteger(body.orderId)
    ? body.orderId
    : Number.isInteger(body.id)
      ? body.id
      : null;

  if (!code && orderId === null) {
    return res.status(400).json({ error: 'Kode atau ID pesanan tidak valid.' });
  }

  try {
    const order = code
      ? await prisma.order.findUnique({
          where: { code },
          select: {
            id: true,
            code: true,
            userId: true,
            paket: true,
            baseAmount: true,
            uniqueCode: true,
            total: true,
            status: true,
            payerNote: true,
            expiresAt: true,
            claimedAt: true,
            paidAt: true,
          },
        })
      : await prisma.order.findUnique({
          where: { id: orderId },
          select: {
            id: true,
            code: true,
            userId: true,
            paket: true,
            baseAmount: true,
            uniqueCode: true,
            total: true,
            status: true,
            payerNote: true,
            expiresAt: true,
            claimedAt: true,
            paidAt: true,
          },
        });

    if (!order) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }

    if (order.status === 'paid') {
      return res.status(200).json({ success: true, order: publicOrder(order) });
    }

    if (order.status !== 'pending' && order.status !== 'claimed') {
      return res.status(409).json({ error: 'Status pesanan tidak valid.' });
    }

    if (order.expiresAt <= new Date()) {
      return res.status(409).json({ error: 'Pesanan kedaluwarsa.' });
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'paid',
        paidAt: new Date(),
        claimedAt: order.claimedAt ?? new Date(),
      },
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
      },
    });

    await prisma.user.update({
      where: { id: order.userId },
      data: {
        plan: updated.paket,
        planExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return res.status(200).json({ success: true, order: publicOrder(updated) });
  } catch (error) {
    console.error('POST /api/admin/orders/confirm failed:', error.message);
    return res.status(500).json({ error: 'Gagal mengonfirmasi pesanan.' });
  }
}