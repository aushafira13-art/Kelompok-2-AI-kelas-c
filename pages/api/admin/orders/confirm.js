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

  const orderId = Number.isInteger(body.orderId)
    ? body.orderId
    : Number.isInteger(body.id)
      ? body.id
      : null;

  if (!code && orderId === null) {
    return res.status(400).json({ error: 'Kode atau ID pesanan tidak valid.' });
  }

  const thirtyDays = 30 * 24 * 60 * 60 * 1000;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const order = code
        ? await tx.order.findUnique({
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
              confirmedBy: true,
            },
          })
        : await tx.order.findUnique({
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
              confirmedBy: true,
            },
          });

      if (!order) {
        return { notFound: true };
      }

      if (order.status === 'paid') {
        return { alreadyPaid: true, order };
      }

      if (order.status === 'rejected') {
        return { invalid: true, order };
      }

      if (order.status === 'pending' && order.expiresAt <= new Date()) {
        return { expired: true, order };
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'paid',
          paidAt: new Date(),
          confirmedBy: user.email,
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
          confirmedBy: true,
        },
      });

      const currentUser = await tx.user.findUnique({
        where: { id: order.userId },
        select: {
          plan: true,
          planExpiresAt: true,
        },
      });

      const sameActivePlan = Boolean(
        currentUser &&
          currentUser.plan === updatedOrder.paket &&
          currentUser.planExpiresAt &&
          new Date(currentUser.planExpiresAt).getTime() > Date.now(),
      );

      const planExpiresAt = sameActivePlan
        ? new Date(new Date(currentUser.planExpiresAt).getTime() + thirtyDays)
        : new Date(Date.now() + thirtyDays);

      await tx.user.update({
        where: { id: order.userId },
        data: {
          plan: updatedOrder.paket,
          planExpiresAt,
        },
      });

      return { order: updatedOrder };
    });

    if (result.notFound) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }

    if (result.alreadyPaid) {
      return res.status(200).json({ success: true, order: publicOrder(result.order) });
    }

    if (result.invalid) {
      return res.status(409).json({ error: 'Status pesanan tidak valid.' });
    }

    if (result.expired) {
      return res.status(409).json({ error: 'Pesanan kedaluwarsa.' });
    }

    return res.status(200).json({ success: true, order: publicOrder(result.order) });
  } catch (error) {
    console.error('POST /api/admin/orders/confirm failed:', error.message);
    return res.status(500).json({ error: 'Gagal mengonfirmasi pesanan.' });
  }
  });
}
