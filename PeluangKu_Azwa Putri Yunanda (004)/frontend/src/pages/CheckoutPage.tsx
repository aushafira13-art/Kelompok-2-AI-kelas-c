import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import PageContainer from '../components/PageContainer'

interface QrisOrder {
  orderId: string;
  amount: number;
  payload: string;
  expiresAt: string;
}

function formatRp(n: number): string {
  return 'Rp ' + n.toLocaleString('id-ID');
}

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const plan = searchParams.get('plan') || 'gratis';
  const isLoggedIn = !!searchParams.get('auth');

  const [order, setOrder] = useState<QrisOrder | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [now, setNow] = useState<number>(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const startPayment = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/qris/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paket: plan }),
      });
      const data = (await res.json().catch(() => null)) as QrisOrder | { error?: string } | null;
      if (!res.ok || !data || !('orderId' in data)) {
        setError(
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : 'Gagal membuat pembayaran QRIS (mode demo).'
        );
        setLoading(false);
        return;
      }
      setOrder(data);
      const url = await QRCode.toDataURL(data.payload);
      setQrDataUrl(url);
      setLoading(false);
    } catch {
      setError('Gagal terhubung ke server (mode demo).');
      setLoading(false);
    }
  };

  const claim = async () => {
    if (!order) return;
    setClaiming(true);
    setError(null);
    try {
      const res = await fetch(`/api/qris/order/${order.orderId}/claim`, { method: 'POST' });
      const data = (await res.json().catch(() => null)) as
        | { orderId?: string; status?: string; error?: string }
        | null;
      if (!res.ok) {
        setError(
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : 'Gagal konfirmasi (mode demo).'
        );
        setClaiming(false);
        return;
      }
      window.location.href = `/status-pembayaran?order=${order.orderId}`;
    } catch {
      setError('Gagal terhubung ke server (mode demo).');
      setClaiming(false);
    }
  };

  const secondsLeft = order
    ? Math.max(0, Math.floor((new Date(order.expiresAt).getTime() - now) / 1000))
    : 0;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const expired = secondsLeft <= 0;

  return (
    <PageContainer>
      <main>
        <h1 className="text-2xl font-serif text-slate-900">Checkout</h1>

        <div className="mt-6 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-800">Ringkasan Paket</h2>
          <p className="text-sm text-slate-500">
            Plan: <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-xs">{plan}</span>
            {isLoggedIn ? <span className="ml-2 text-emerald-600">· Sudah login</span> : <span className="ml-2 text-amber-600">· Belum login (demo only)</span>}
          </p>

          <div className="mt-4 border-t border-slate-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between"><span>Paket</span><span className="font-medium">{plan === 'gratis' ? 'Gratis' : 'Lanjutan'}</span></div>
            <div className="flex justify-between"><span>Harga</span><span className="font-mono">{plan === 'gratis' ? 'Rp 0' : 'Rp 49.000'}</span></div>
            <div className="flex justify-between"><span>Biaya pembayaran</span><span className="font-mono">Rp 0 (tanpa biaya tambahan)</span></div>
          </div>
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={startPayment}
            disabled={loading}
            className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'Membuat pembayaran...' : 'Bayar dengan QRIS'}
          </button>

          {error && (
            <div className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <p className="mt-3 text-xs text-slate-400">
            Demo tugas kuliah: pembayaran ini sungguhan, masuk ke akun pengembang, dan dikonfirmasi manual. Jangan membayar jika hanya mencoba.
          </p>
        </div>

        {order && (
          <div className="mt-6 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>No. Order</span>
              <span className="font-mono">{order.orderId}</span>
            </div>

            <div className="mt-4 text-center">
              <p className="text-sm text-slate-500">Pindai QRIS untuk membayar</p>
              <div className="mt-3 inline-block rounded-xl border border-slate-200 p-3">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="QRIS" className="h-56 w-56" />
                ) : (
                  <span className="flex h-56 w-56 items-center justify-center text-xs text-slate-400">Membuat QR...</span>
                )}
              </div>
            </div>

            <div className="mt-4 text-center">
              <p className="text-sm text-slate-500">Nominal</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">{formatRp(order.amount)}</p>
              <p className={`mt-2 text-sm font-medium ${expired ? 'text-rose-600' : 'text-amber-700'}`}>
                {expired ? 'Pembayaran kedaluwarsa' : `Sisa waktu: ${mm}:${ss}`}
              </p>
            </div>

            <button
              type="button"
              onClick={claim}
              disabled={claiming || expired}
              className="mt-6 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {claiming ? 'Mengirim...' : 'Saya sudah bayar'}
            </button>
          </div>
        )}
      </main>
    </PageContainer>
  );
}