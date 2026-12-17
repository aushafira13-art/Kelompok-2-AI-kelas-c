'use client';

import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useRef, useState } from 'react';
import { getCurrentUser } from '../src/lib/sessionSync';
import { PLANS } from '../src/lib/plans';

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

function statusLabel(status) {
  if (status === 'claimed') return 'Menunggu konfirmasi';
  if (status === 'pending') return 'Menunggu pembayaran';
  return status || '—';
}

export default function Bayar() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [paket, setPaket] = useState(null);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [payerNote, setPayerNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState(null);
  const createdRef = useRef(false);

  async function createOrder(paketValue) {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paket: paketValue }),
      });
      const body = await response.json().catch(() => ({}));

      if (response.status === 401) {
        router.replace('/login');
        return;
      }

      if (!response.ok) {
        setError(body.error || 'Gagal membuat pesanan.');
        return;
      }

      setOrder(body);
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    (async () => {
      const currentUser = await getCurrentUser();

      if (!active) return;

      if (!currentUser) {
        router.replace('/login');
        return;
      }

      setChecking(false);

      const queryPaket = router.isReady ? router.query.paket : null;
      const value =
        typeof queryPaket === 'string' && PLANS[queryPaket] ? queryPaket : null;

      if (!value) {
        setError('Paket tidak valid. Pilih Pro atau Sprint.');
        return;
      }

      setPaket(value);

      if (!createdRef.current) {
        createdRef.current = true;
        await createOrder(value);
      }
    })();

    return () => {
      active = false;
    };
  }, [router.isReady, router.query.paket, router]);

  useEffect(() => {
    let active = true;

    if (!order?.qris) {
      setQrDataUrl('');

      if (order) {
        setError(
          order.status === 'claimed' || order.status === 'paid'
            ? 'QR tidak diperlukan; pesanan sedang dikonfirmasi.'
            : 'QR tidak tersedia. Muat ulang halaman atau hubungi admin.',
        );
      }

      return;
    }

    setError('');

    (async () => {
      try {
        const QRCode = await import('qrcode');
        const toDataURL = QRCode.toDataURL || QRCode.default?.toDataURL;

        if (typeof toDataURL !== 'function') {
          if (active) {
            setError('Gagal membuat QR. Periksa konfigurasi halaman dan coba lagi.');
          }
          return;
        }

        toDataURL(
          order.qris,
          { width: 240, margin: 2, errorCorrectionLevel: 'M' },
          (err, url) => {
            if (!active) return;
            if (err) {
              setError('Gagal membuat QR. Coba muat ulang atau hubungi admin.');
            } else {
              setQrDataUrl(url);
            }
          },
        );
      } catch {
        if (active) setError('Gagal memuat QR. Coba muat ulang.');
      }
    })();

    return () => {
      active = false;
    };
  }, [order?.qris]);

  async function handleClaim() {
    if (!order || claiming) return;

    setClaiming(true);
    setError('');
    setNotice('');

    try {
      const response = await fetch('/api/orders/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: order.code,
          payerNote: payerNote.trim() || undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(body.error || 'Gagal mengonfirmasi pembayaran.');
        return;
      }

      const nextOrder = body.order || body;
      setOrder((previous) => ({
        ...nextOrder,
        qris: nextOrder.qris || previous?.qris,
      }));
      setNotice(
        'Pembayaran diterima. Menunggu konfirmasi, biasanya maksimal 1x24 jam.',
      );

      try {
        const me = await getCurrentUser();
        if (me) setUser(me);
      } catch {
        // No-op: the order status is enough for this screen.
      }
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setClaiming(false);
    }
  }

  function downloadQr() {
    if (!qrDataUrl) return;

    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'qris-stoefl.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="text-sm font-medium text-slate-600">Memuat...</p>
      </div>
    );
  }

  if (!paket) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Paket tidak ditemukan</h1>
          <p className="mt-2 text-sm text-slate-600">
            Pilih Pro atau Sprint di halaman harga untuk melanjutkan checkout.
          </p>
          <Link
            href="/harga"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Lihat paket
          </Link>
        </div>
      </div>
    );
  }

  const plan = PLANS[paket];
  const currentOrder = order;
  const orderStatus = currentOrder?.status || 'pending';

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <Head>
        <title>Checkout QRIS | STOEFL</title>
      </Head>

      <main className="mx-auto max-w-4xl px-4">
        <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900">
          Bayar lewat QRIS, dikonfirmasi maksimal 1x24 jam.
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">Checkout QRIS</h1>
            <p className="mt-1 text-sm text-slate-600">
              Selesaikan pembayaran untuk mengaktifkan paket {plan.name}.
            </p>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-600">Nama paket</span>
                <span className="font-semibold text-slate-900">{plan.name}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-4">
                <span className="text-slate-600">Harga</span>
                <span className="font-semibold text-slate-900">
                  {formatPrice(plan.price)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-4">
                <span className="text-slate-600">Kode unik</span>
                <span className="font-semibold text-slate-900">
                  {currentOrder?.uniqueCode ?? '—'}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4 border-t border-slate-200 pt-3">
                <span className="font-semibold text-slate-800">TOTAL</span>
                <span className="text-2xl font-extrabold text-indigo-700">
                  {formatPrice(currentOrder?.total ?? plan.price)}
                </span>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 text-center">
              <p className="text-sm font-semibold text-slate-900">QRIS</p>
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QRIS pembayaran"
                  className="mx-auto mt-3 h-56 w-56 rounded-xl border border-slate-200 bg-white p-2"
                />
              ) : (
                <div className="mx-auto mt-3 flex h-56 w-56 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-500">
                  {!order && !loading
                    ? 'QR belum tersedia'
                    : order && !order.qris
                      ? 'QR tidak tersedia'
                      : 'Memuat QR...'}
                </div>
              )}
              <button
                type="button"
                onClick={downloadQr}
                disabled={!qrDataUrl}
                className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                Unduh QR
              </button>
            </div>

            {currentOrder && (
              <div className="mt-4 space-y-1 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-600">Kode pesanan</span>
                  <span className="font-semibold text-slate-900">
                    {currentOrder.code}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-600">Batas waktu</span>
                  <span className="font-semibold text-slate-900">
                    {formatDate(currentOrder.expiresAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-600">Status</span>
                  <span className="font-semibold text-indigo-700">
                    {statusLabel(orderStatus)}
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {notice && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                {notice}
              </div>
            )}

            <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-slate-900">Langkah pembayaran</h2>
              <ol className="mt-3 space-y-2 text-sm text-slate-700">
                <li>1. Scan QR dengan aplikasi pembayaran apa pun.</li>
                <li>
                  2. Pastikan nama penerima &quot;HANIN, Digital &amp; Kreatif&quot; dan
                  nominal sama dengan total. Jangan ubah nominal.
                </li>
                <li>3. Setelah bayar, tekan &quot;Saya sudah bayar&quot;.</li>
                <li>
                  4. Paket aktif setelah pembayaran dikonfirmasi, biasanya maksimal
                  1x24 jam.
                </li>
              </ol>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Jika nominal tidak terisi otomatis, ketik persis sesuai total.
            </p>

            <div className="mt-4">
              <label
                htmlFor="payerNote"
                className="text-sm font-medium text-slate-800"
              >
                Nama pengirim (opsional)
              </label>
              <input
                id="payerNote"
                value={payerNote}
                onChange={(event) => setPayerNote(event.target.value)}
                maxLength={60}
                placeholder="Nama pengirim"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <button
              type="button"
              onClick={handleClaim}
              disabled={!currentOrder || claiming}
              className="mt-4 w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {claiming ? 'Memproses...' : 'Saya sudah bayar'}
            </button>

            <div className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:justify-between">
              <Link href="/harga" className="font-medium text-indigo-700 underline">
                Ganti paket
              </Link>
              <Link href="/pesanan" className="font-medium text-slate-600 underline">
                Lihat pesanan
              </Link>
            </div>
          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Yang kamu dapatkan</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>Latihan harian tanpa batas</li>
              <li>Penjelasan AI lebih banyak</li>
              <li>Coach AI lebih banyak</li>
            </ul>
            <div className="mt-5 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-900">
              <p className="font-semibold">Akses 30 hari</p>
              <p className="mt-1 text-indigo-800">
                Paket akan aktif setelah pembayaran dikonfirmasi.
              </p>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Pembayaran diproses lewat QRIS. Konfirmasi biasanya maksimal 1x24 jam.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
