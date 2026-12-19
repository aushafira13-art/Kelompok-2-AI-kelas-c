import { Link } from 'react-router-dom'
import Logo from './Logo'
import { TECH_PARTNERS } from '../data/tech'

const footerLinks = [
  { path: '/', label: 'Beranda' },
  { path: '/cari', label: 'Cari Peluang' },
  { path: '/cocokkan', label: 'Cocokkan Aku' },
  { path: '/harga', label: 'Harga' },
  { path: '/lapor', label: 'Lapor' },
]

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <Logo />
            <p className="text-xs text-slate-500">Data contoh untuk demo.</p>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {footerLinks.map(({ path, label }) => (
              <Link
                key={path}
                to={path}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {label}
              </Link>
            ))}
            <Link
              to="/bantuan"
              className="rounded-full px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Bantuan
            </Link>
          </div>
        </div>

        <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-400">
          Layanan ini adalah demo kampus: data bersifat contoh, status verifikasi
          bersifat placeholder, dan bukan sarana resmi perekrutan.
        </p>

        {/* TechStrip */}
        <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
          <span className="font-medium">Dibangun dengan:</span>{' '}
          {TECH_PARTNERS.map((tech, i) => (
            <span key={tech} className="mr-2">
              {tech}
              {i < TECH_PARTNERS.length - 1 && <span className="px-1">•</span>}
            </span>
          ))}
        </div>
      </div>
    </footer>
  )
}