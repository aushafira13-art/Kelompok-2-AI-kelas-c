import { withPrisma } from '../../src/lib/prisma';
import { getUserFromRequest } from '../../src/lib/auth';
import { PLANS } from '../../src/lib/plans';
import { toDynamicQris } from '../../src/lib/qris';
import { generateOrderCode, pickUniqueCode } from '../../src/lib/orders';

const MAX_OPEN_ORDERS = 3;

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

function orderResponse(order) {
  return {
    code: order.code,
    paket: order.paket,
    baseAmount: order.baseAmount,
    uniqueCode: order.uniqueCode,
    total: order.total,
    status: order.status,
    expiresAt: order.expiresAt,
  };
}

function responseWithQris(order) {
  return {
    ...orderResponse(order),
    qris: toDynamicQris(process.env.QRIS_BASE, order.total),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withPrisma(async (prisma) => {
    const user = await getUserFromRequest(req, prisma);

    if (!user) {
      return res.status(401).json({ error: 'Silakan masuk.' });
    }

    if (req.method === 'GET') {
    try {
      const orders = await prisma.order.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      const now = new Date();

      return res.status(200).json(
        orders.map((order) => {
          const expired = order.status === 'pending' && order.expiresAt <= now;
          const status = expired ? 'expired' : order.status;
          const result = { ...orderResponse(order), status };

          if (order.status === 'pending' && !expired && process.env.QRIS_BASE) {
            result.qris = toDynamicQris(process.env.QRIS_BASE, order.total);
          }

          return result;
        }),
      );
    } catch (error) {
      console.error('GET /api/orders failed:', error.message, error.code);
      return res.status(500).json({
        error: orderErrorMessage(
          error,
          'Terjadi kesalahan saat mengambil pesanan. Coba lagi atau hubungi admin.',
        ),
      });
    }
  }

  const body = req.body;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Data pesanan tidak valid.' });
  }

  const { paket } = body;

  if (paket !== 'pro' && paket !== 'sprint') {
    return res.status(400).json({ error: 'Paket tidak valid.' });
  }

  if (!process.env.QRIS_BASE) {
    console.error('Env kurang: QRIS_BASE');
    return res
      .status(500)
      .json({ error: 'Konfigurasi QRIS belum lengkap. Hubungi admin.' });
  }

  try {
    const now = new Date();
    const openOrders = await prisma.order.findMany({
      where: {
        userId: user.id,
        OR: [
          { status: 'pending', expiresAt: { gt: now } },
          { status: 'claimed', expiresAt: { gt: now } },
        ],
      },
    });

    const samePending = openOrders.find(
      (order) => order.status === 'pending' && order.paket === paket,
    );

    if (samePending) {
      return res.status(200).json(responseWithQris(samePending));
    }

    const samePaketOpen = openOrders.some((order) => order.paket === paket);
    const samePlan = user.plan === paket;

    if (
      openOrders.length >= MAX_OPEN_ORDERS &&
      !samePaketOpen &&
      !samePlan
    ) {
      return res.status(429).json({ error: 'Terlalu banyak pesanan. Maksimal 3 pesanan terbuka.' });
    }

    const baseAmount = PLANS[paket].price;
    const uniqueCode = pickUniqueCode(
      baseAmount,
      openOrders.map((order) => order.total),
    );

    if (uniqueCode === null) {
      return res.status(503).json({
        error: 'Kode order tidak tersedia, coba lagi.',
      });
    }

    const total = baseAmount + uniqueCode;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const code = generateOrderCode();

    const order = await prisma.order.create({
      data: {
        code,
        userId: user.id,
        paket,
        baseAmount,
        uniqueCode,
        total,
        status: 'pending',
        expiresAt,
      },
    });

    return res.status(201).json(responseWithQris(order));
  } catch (error) {
    console.error('POST /api/orders failed:', error.message, error.code);
    return res.status(500).json({
      error: orderErrorMessage(
        error,
        'Terjadi kesalahan saat membuat pesanan. Coba lagi atau hubungi admin.',
      ),
    });
  }
  });
}