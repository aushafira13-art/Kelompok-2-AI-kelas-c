import { prisma } from '../../../src/lib/prisma';
import { getUserFromRequest } from '../../../src/lib/auth';

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateLimitStore = new Map();

function isRateLimited(userId) {
  const now = Date.now();
  const entry = rateLimitStore.get(userId);

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

function publicOrder(order) {
  return {
    code: order.code,
    paket: order.paket,
    baseAmount: order.baseAmount,
    uniqueCode: order.uniqueCode,
    total: order.total,
    status: order.status,
    payerNote: order.payerNote,
    expiresAt: order.expiresAt,
    claimedAt: order.claimedAt,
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

  if (isRateLimited(user.id)) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi.' });
  }

  const body = req.body;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Data pesanan tidak valid.' });
  }

  const { code, payerNote } = body;

  if (typeof code !== 'string' || code.trim() === '') {
    return res.status(400).json({ error: 'Kode pesanan tidak valid.' });
  }

  if (payerNote != null && (typeof payerNote !== 'string' || payerNote.length > 60)) {
    return res.status(400).json({ error: 'Catatan pembayar maksimal 60 karakter.' });
  }

  const note =
    typeof payerNote === 'string' && payerNote.trim() !== ''
      ? payerNote.trim()
      : null;

  try {
    const order = await prisma.order.findFirst({
      where: { code: code.trim(), userId: user.id },
    });

    if (!order) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }

    if (order.status === 'claimed') {
      return res.status(200).json({ success: true, order: publicOrder(order) });
    }

    if (order.status !== 'pending') {
      return res.status(409).json({ error: 'Status pesanan tidak valid.' });
    }

    if (order.expiresAt <= new Date()) {
      return res.status(409).json({ error: 'Pesanan kedaluwarsa.' });
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'claimed',
        claimedAt: new Date(),
        payerNote: note,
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
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        plan: updated.paket,
        planExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return res.status(200).json({ success: true, order: publicOrder(updated) });
  } catch (error) {
    console.error('POST /api/orders/claim failed:', error.message);
    return res.status(500).json({ error: 'Gagal memproses konfirmasi.' });
  }
}