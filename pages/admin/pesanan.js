'use client';

import Head from 'next/head';
import { useCallback, useEffect, useState } from 'react';
import { getCurrentUser } from '../../src/lib/sessionSync';

function formatPrice(price) {
  return `Rp${Number(price).toLocaleString('id-ID')}`;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminPesanan() {
  const [me, setMe] = useState(null);
  const [access, setAccess] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState(null);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    const response = await fetch('/api/admin/orders');

    if (response.status === 403) {
      setAccess(false);
      return;
    }

    if (!response.ok) {
      setError('Gagal memuat pesanan.');
      return;
    }

    const body = await response.json().catch(() => ({}));
    const items = Array.isArray(body) ? body : body.orders || [];
    setOrders(items);
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      const current = await getCurrentUser();

      if (!active) return;

      setMe(current);

      if (!current || !current.isAdmin) {
        setAccess(false);
        setLoading(false);
        return;
      }

      setAccess(true);
      await loadOrders();

      if (active) setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [loadOrders]);

  async function handleAction(order, action) {
    if (busyCode) return;

    const message =
      action === 'confirm'
        ? `Konfirmasi pesanan ${order.code}? Uang sudah masuk.`
        : `Tolak pesanan ${order.code}?`;

    if (!window.confirm(message)) return;

    setBusyCode(order.code);
    setError('');

    try {
      const response = await fetch(`/api/admin/orders/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: order.code }),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(body.error || 'Gagal memproses pesanan.');
        return;
      }

      await loadOrders();
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setBusyCode(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <Head>
        <title>Admin Pesanan | STOEFL</title>
        <meta name="robots" content="noindex" />
      </Head>

      <main className="mx-auto max-w-5xl px-4">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Pesanan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Konfirmasi atau tolak pesanan pembayaran.
        </p>

        {!access ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-slate-700">Tidak ada akses</p>
          </div>
        ) : loading ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-slate-600">Memuat...</p>
          </div>
        ) : (
          <>
            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {orders.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <p className="text-sm text-slate-600">Belum ada pesanan.</p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {orders.map((order) => {
                  const name = order.user?.name || order.name;
                  const email = order.user?.email || order.email;
                  const busy = busyCode === order.code;

                  return (
                    <article
                      key={order.id ?? order.code}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-mono text-sm font-bold text-slate-900">
                              {order.code}
                            </h2>
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                              {order.paket === 'pro'
                                ? 'Pro'
                                : order.paket === 'sprint'
                                  ? 'Sprint'
                                  : order.paket}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              {order.status}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-700">{name}</p>
                          <p className="truncate text-xs text-slate-500">{email}</p>
                          <p className="mt-2 text-sm">
                            TOTAL{' '}
                            <span className="text-lg font-extrabold text-slate-900">
                              {formatPrice(order.total)}
                            </span>
                          </p>
                          {order.payerNote && (
                            <p className="mt-1 text-xs text-slate-600">
                              Catatan pembayar: {order.payerNote}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-500">
                            Dibuat: {formatDate(order.createdAt)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Kedaluwarsa: {formatDate(order.expiresAt)}
                          </p>
                          {order.claimedAt && (
                            <p className="text-xs text-slate-500">
                              Diklaim: {formatDate(order.claimedAt)}
                            </p>
                          )}
                          {order.paidAt && (
                            <p className="text-xs text-slate-500">
                              Dibayar: {formatDate(order.paidAt)}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                          <button
                            type="button"
                            onClick={() => handleAction(order, 'confirm')}
                            disabled={busy}
                            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                          >
                            {busy ? 'Memproses...' : 'Konfirmasi (uang sudah masuk)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(order, 'reject')}
                            disabled={busy}
                            className="rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:bg-slate-100"
                          >
                            {busy ? 'Memproses...' : 'Tolak'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={loadOrders}
              className="mt-5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Muat ulang
            </button>
          </>
        )}
      </main>
    </div>
  );
}