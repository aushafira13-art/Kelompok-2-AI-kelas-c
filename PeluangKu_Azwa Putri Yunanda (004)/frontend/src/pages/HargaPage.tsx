import { Link } from 'react-router-dom'
import PageContainer from '../components/PageContainer'
import { PACKAGES } from '../data/plans'
export default function HargaPage() {
  return (
    <PageContainer>
      <main>
        <div className="text-center mb-10">
          <h1 className="text-3xl font-serif text-slate-900">Harga & Paket</h1>
          <p className="mt-2 text-slate-500">Harga adalah asumsi awal untuk demo kampus. Pembayaran paket Lanjutan memakai QRIS dan dikonfirmasi manual oleh admin.</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PACKAGES.map((p) => (
            <div
              key={p.name}
              className={`rounded-2xl border p-6 shadow-sm transition hover:shadow-md ${p.isActive ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200/50 opacity-60'}`}
            >
              <h2 className="text-xl font-serif text-slate-900">{p.name}</h2>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{p.price}</p>
              <p className="mt-1 text-xs text-slate-400">{p.note}</p>
              <ul className="mt-4 space-y-2 text-sm text-slate-600">
                {p.features.map((f) => (
                  <li key={f} className="flex justify-start gap-2">
                    <span className="text-amber-500">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                to={p.isActive ? p.buttonHref : '#'}
                className={`mt-4 block rounded-xl px-4 py-2 text-center text-sm font-semibold transition ${p.isActive ? 'bg-slate-900 text-white hover:bg-slate-700' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
              >
                {p.buttonLabel}
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl bg-slate-900 p-6 text-white">
          <h3 className="text-lg font-semibold">Catatan Harga</h3>
          <p className="text-sm text-slate-300">Harga adalah asumsi awal untuk demo kampus. Pembayaran paket Lanjutan memakai QRIS dan dikonfirmasi manual oleh admin.</p>
        </div>
      </main>
    </PageContainer>
  );
}