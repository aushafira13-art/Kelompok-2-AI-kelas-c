import { useState } from 'react';
import PageContainer from '../components/PageContainer'
import { Link } from 'react-router-dom';

export default function LaporPage() {
  const [opportunityId, setOpportunityId] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    // Simulate POST /api/reports
    setTimeout(() => {
      setStatus('success');
      setOpportunityId('');
      setMessage('');
    }, 600);
  };

  return (
    <PageContainer>
      <main>
        <h1 className="text-2xl font-serif text-slate-900">Laporkan Peluang Mencurigakan</h1>

        <div className="mt-6 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          <p className="text-sm text-slate-500">
            Laporkan lowongan atau profil yang mencurigakan. Laporan akan ditinjau tim PeluangKu.
          </p>

          {status === 'success' ? (
            <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
              ✅ Terima kasih! Laporan kamu telah terkirim. Tim akan meninjau dalam 1x24 jam.
            </div>
          ) : (
            <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Nama peluang atau tautan</label>
                  <input
                    type="text"
                    value={opportunityId}
                    onChange={(e) => setOpportunityId(e.target.value)}
                    placeholder="Contoh: Magang Marketing di ..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Nama kamu</label>
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Nama lengkapmu"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-700">Alasan mencurigakan</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Jelaskan mengapa lowongan ini mencurigakan (biar makin jelas)..."
                  rows={4}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="rounded-xl bg-amber-500 px-6 py-2.5 font-semibold text-white transition hover:bg-amber-400 disabled:opacity-50"
                >
                  {status === 'submitting' ? 'Mengirim...' : 'Kirim Laporan'}
                </button>
                <Link
                  to="/cari"
                  className="rounded-xl border border-slate-300 px-6 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Batal
                </Link>
              </div>
            </form>
          )}
        </div>
      </main>
    </PageContainer>
  );
}
