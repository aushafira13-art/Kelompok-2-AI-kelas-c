'use client';

import Link from 'next/link';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { getCurrentUser } from '../src/lib/sessionSync';

const STATUS_LABEL = {
  pending: 'Menunggu pembayaran',
  claimed: 'Menunggu konfirmasi',
  paid: 'Aktif',
  rejected: 'Ditolak',
  expired: 'Kedaluwarsa',
};

const STATUS_CLASS = {
  pending: 'bg-amber-100 text-amber-800',
  claimed: 'bg-indigo-100 text-indigo-800',
  paid: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
  expired: 'bg-slate-200 text-slate-700',
};

function formatPrice(price) {
  return `Rp${Number(price).toLocaleString('id-ID')}`;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default function Pesanan() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setRefreshing(true);
    setError('');

    try {
      const [me, response] = await Promise.all([
        getCurrentUser(),
        fetch('/api/orders'),
      ]);

      if (!me) {
        router.replace('/login');
        return;
      }

      setUser(me);

      if (!response.ok) {
        setError('Gagal memuat pesanan.');
        return;
      }

      const body = await response.json().catch(() => ({}));
      const items = Array.isArray(body) ? body : body.orders || [];
      setOrders(items);
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePay(order) {
    router.push(`/bayar?paket=${order.paket}`);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="text-sm font-medium text-slate-600">Memuat pesanan...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <main className="mx-auto max-w-4xl px-4">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Pesanan</h1>
            <p className="mt-1 text-sm text-slate-600">
              Status pembayaran dan paket akunmu.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={refreshing}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            {refreshing ? 'Memuat ulang...' : 'Muat ulang status'}
          </button>
        </div>

        {user && (
          <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Paket aktif</h2>
            <p className="mt-1 text-sm text-slate-600">
              {user.plan === 'pro'
                ? 'Pro'
                : user.plan === 'sprint'
                  ? 'Sprint'
                  : 'Gratis'}
              {user.planExpiresAt
                ? ` · berakhir ${formatDate(user.planExpiresAt)}`
                : ''}
            </p>
          </section>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="text-sm text-slate-600">
              Kamu belum punya pesanan.
            </p>
            <Link
              href="/harga"
              className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Lihat paket
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const label = STATUS_LABEL[order.status] || 'Menunggu pembayaran';
              const className = STATUS_CLASS[order.status] || STATUS_CLASS.pending;

              return (
                <div
                  key={order.id ?? order.code}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">
                          {order.paket === 'pro'
                            ? 'Pro'
                            : order.paket === 'sprint'
                              ? 'Sprint'
                              : order.paket}
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
                        >
                          {label}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatPrice(order.total)} · {order.code}
                      </p>
                      <p className="text-xs text-slate-500">
                        Batas waktu: {formatDate(order.expiresAt)}
                      </p>
                    </div>
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handlePay(order)}
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Bayar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}