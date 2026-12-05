import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';

const PACKAGES = {
  pro: {
    name: 'Pro',
    price: 'Rp39.000',
    note: 'Rp39.000/bulan',
    features: [
      'Latihan harian tanpa batas 10 soal per sesi',
      'Prediksi skor lebih rinci',
      'Target tracker dan progres lengkap',
    ],
  },
  sprint: {
    name: 'Sprint',
    price: 'Rp69.000',
    note: 'Akses 30 hari',
    features: [
      'Akses 30 hari',
      'Latihan harian tanpa batas',
      'Prioritas dukungan',
    ],
  },
};

export async function getServerSideProps(context) {
  const queryPaket = context.query.paket;
  const initialPaket =
    typeof queryPaket === 'string' && PACKAGES[queryPaket] ? queryPaket : null;

  return { props: { initialPaket } };
}

export default function Bayar({ initialPaket }) {
  const router = useRouter();
  const [metode, setMetode] = useState('qris');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [result, setResult] = useState(null);

  const queryPaket = router.isReady ? router.query.paket : initialPaket;
  const paket =
    typeof queryPaket === 'string' && PACKAGES[queryPaket] ? queryPaket : null;
  const data = paket ? PACKAGES[paket] : null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!paket) {
      setError('Paket tidak valid. Pilih Pro atau Sprint.');
      return;
    }

    setLoading(true);
    setError('');
    setNeedsLogin(false);
    setResult(null);

    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paket }),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401) {
          setNeedsLogin(true);
          setError('Silakan masuk terlebih dahulu.');
        } else {
          setError(body.error || 'Gagal memproses pembayaran demo.');
        }
        return;
      }

      setResult(body);
    } catch (e) {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  if (!data) {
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

  if (result) {
    const resultPlan = result.plan || (result.user && result.user.plan) || data.name;
    const resultLabel =
      resultPlan === 'pro' ? 'Pro' : resultPlan === 'sprint' ? 'Sprint' : resultPlan;
    const resultExpiry =
      result.planExpiresAt || (result.user && result.user.planExpiresAt);
    const expiryLabel = resultExpiry
      ? new Date(resultExpiry).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })
      : '—';

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
          <div className="text-4xl">✅</div>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">
            Pembayaran demo berhasil
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Paket <strong>{resultLabel}</strong> aktif sampai{' '}
            <strong>{expiryLabel}</strong>.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            MODE DEMO, tidak ada pembayaran sungguhan.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link
              href="/dashboard"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Ke Dashboard
            </Link>
            <Link
              href="/harga"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Beli paket lain
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <Head>
        <title>Checkout | STOEFL</title>
      </Head>

      <main className="mx-auto max-w-4xl px-4">
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          MODE DEMO, tidak ada pembayaran sungguhan.
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h1 className="text-2xl font-bold text-slate-900">Checkout simulasi</h1>
            <p className="mt-1 text-sm text-slate-600">
              Selesaikan langkah ini untuk mengaktifkan paket {data.name}.
            </p>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Ringkasan pesanan
              </p>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-600">Paket</span>
                  <span className="font-semibold text-slate-900">{data.name}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-600">Harga</span>
                  <span className="font-semibold text-slate-900">{data.price}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-600">Akses</span>
                  <span className="font-semibold text-slate-900">30 hari</span>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-2">
                  <span className="font-semibold text-slate-800">Total</span>
                  <span className="font-bold text-indigo-700">{data.price}</span>
                </div>
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-slate-800">
                Metode pembayaran (simulasi)
              </legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {[
                  { id: 'qris', label: 'QRIS' },
                  { id: 'transfer', label: 'Transfer bank' },
                ].map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setMetode(method.id)}
                    aria-pressed={metode === method.id}
                    className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                      metode === method.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Metode terpilih:{' '}
              <strong>{metode === 'qris' ? 'QRIS' : 'Transfer bank'}</strong> —
              referensi demo{' '}
              <strong>
                STOEFL-{Math.random().toString(36).slice(2, 8).toUpperCase()}
              </strong>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <p>{error}</p>
                {needsLogin && (
                  <Link
                    href="/login"
                    className="mt-1 inline-block font-semibold underline"
                  >
                    Masuk
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-5 w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {loading ? 'Memproses...' : 'Bayar (Demo)'}
            </button>

            <div className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:justify-between">
              <Link href="/harga" className="font-medium text-indigo-700 underline">
                Ganti paket
              </Link>
              <Link href="/dashboard" className="font-medium text-slate-600 underline">
                Ke dashboard
              </Link>
            </div>
          </form>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Yang kamu dapatkan</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {data.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <span className="text-indigo-600">•</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-900">
              <p className="font-semibold">Akses 30 hari</p>
              <p className="mt-1 text-indigo-800">
                Paket akan aktif segera setelah pembayaran demo selesai.
              </p>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Ini demo sederhana. Tidak ada data kartu, saldo, atau pembayaran
              sungguhan yang diproses.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}