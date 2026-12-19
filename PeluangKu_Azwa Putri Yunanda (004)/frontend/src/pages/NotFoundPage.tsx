import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <h1 className="text-3xl font-serif text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-sm text-slate-500">
        Halaman yang Anda cari tidak tersedia.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 font-semibold text-white transition hover:bg-slate-700"
        >
          Kembali ke beranda
        </Link>
      </div>
    </div>
  )
}
