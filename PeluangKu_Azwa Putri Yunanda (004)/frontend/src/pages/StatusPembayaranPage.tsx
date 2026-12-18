import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageContainer from '../components/PageContainer'

interface Order {
  id: string;
  plan: string;
  amount: number;
  status: string;
  provider: string;
  created_at: string;
  paid_at: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu pembayaran',
  menunggu_verifikasi: 'Menunggu verifikasi',
  paid: 'Lunas',
  failed: 'Gagal',
};

export default function StatusPembayaranPage() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState<boolean>(!!orderId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      setError('Tidak ada nomor order.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/qris/order/${orderId}`);
        const data = (await res.json().catch(() => null)) as Order | { error?: string } | null;
        if (!res.ok || !data || !('id' in data)) {
          if (!cancelled) setError(data && 'error' in data ? data.error || 'Order tidak ditemukan.' : 'Order tidak ditemukan.');
          return;
        }
        if (!cancelled) setOrder(data);
      } catch {
        if (!cancelled) setError('Gagal memuat status pembayaran (mode demo).');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [orderId]);

  const statusLabel = order ? (STATUS_LABEL[order.status] ?? order.status) : '';

  return (
    <PageContainer>
      <main>
        <h1 className="text-2xl font-serif text-slate-900">Status Pembayaran</h1>

        <div className="mt-6 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          {loading && <p className="text-sm text-slate-500">Memuat status...</p>}

          {!loading && error && (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {!loading && !error && order && (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm text-slate-500">No. Order</p>
                <p className="font-mono text-sm text-slate-800">{order.id}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Status</p>
                <p className={`font-semibold ${order.status === 'menunggu_verifikasi' ? 'text-amber-700' : 'text-slate-800'}`}>
                  {statusLabel}
                </p>
                {order.status === 'menunggu_verifikasi' && (
                  <p className="mt-1 text-xs text-slate-500">
                    Admin akan memeriksa pembayaranmu. Simpan nomor order ini.
                  </p>
                )}
              </div>
              <div className="md:col-span-2">
                <p className="text-sm text-slate-500">Detail Pembayaran</p>
                <div className="mt-2 grid gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Paket</span>
                    <span className="font-medium text-slate-800">{order.plan ? order.plan.charAt(0).toUpperCase() + order.plan.slice(1) : order.plan}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Jumlah</span>
                    <span className="font-medium text-slate-800">Rp {order.amount.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Provider</span>
                    <span className="font-medium text-slate-800">QRIS</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Waktu</span>
                    <span className="font-medium text-slate-800">
                      {new Date(order.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Demo tugas kuliah: pembayaran ini sungguhan, masuk ke akun pengembang, dan dikonfirmasi manual. Jangan membayar jika hanya mencoba.
        </p>
      </main>
    </PageContainer>
  );
}