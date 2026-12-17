import { withPrisma } from '../../../src/lib/prisma';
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

function orderErrorMessage(error, fallback) {
  const code = error && error.code;

  if (code === 'P2002') return 'Kode pesanan sudah dipakai, coba lagi.';
  if (code === 'P2003') return 'Data user tidak valid.';
  if (code === 'P2025') return 'Pesanan tidak ditemukan.';
  if (code === 'P2014') return 'Status pesanan tidak valid.';
  if (code === 'P2028') return 'Transaksi dibatalkan, coba lagi.';
  if (
    code === 'P1001' ||
    code === 'P1008' ||
    code === 'P1017' ||
    code === 'P2024'
  ) {
    return 'Koneksi database tidak tersedia, coba lagi.';
  }
  if (code === 'ECONNRESET' || code === 'ETIMEDOUT' || code === 'EPIPE') {
    return 'Koneksi database tidak tersedia, coba lagi.';
  }

  const message = error && typeof error.message === 'string' ? error.message : '';

  if (/QRIS|QRIS_BASE/i.test(message)) {
    return 'Konfigurasi QRIS belum lengkap. Hubungi admin.';
  }
  if (/Terlalu banyak pesanan|Maksimal 3 pesanan/i.test(message)) {
    return 'Terlalu banyak pesanan. Maksimal 3 pesanan terbuka.';
  }
  if (/Paket sudah aktif/i.test(message)) {
    return 'Paket sudah aktif. Gunakan paket lain atau hubungi admin.';
  }

  return fallback;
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

  return withPrisma(async (prisma) => {
    const user = await getUserFromRequest(req, prisma);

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

    return res.status(200).json({ success: true, order: publicOrder(updated) });
  } catch (error) {
    console.error('POST /api/orders/claim failed:', error.message, error.code);
    return res.status(500).json({
      error: orderErrorMessage(
        error,
        'Terjadi kesalahan saat konfirmasi pembayaran. Coba lagi atau hubungi admin.',
      ),
    });
  }
  });
}