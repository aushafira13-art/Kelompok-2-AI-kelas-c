import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Logo from './Logo'

const navItems = [
  { path: '/', label: 'Beranda' },
  { path: '/cari', label: 'Cari Peluang' },
  { path: '/cocokkan', label: 'Cocokkan Aku' },
  { path: '/harga', label: 'Harga' },
  { path: '/lapor', label: 'Lapor' },
]

export default function Navbar() {
  const location = useLocation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 md:px-8">
        <Logo />

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Buka menu"
            onClick={() => setIsOpen(!isOpen)}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {isOpen ? (
                <path d="M6 6L14 14M14 6L6 14" />
              ) : (
                <path d="M4 6H16M4 10H16M4 14H16" />
              )}
            </svg>
          </button>

          <nav className={`${isOpen ? 'flex' : 'hidden'} md:flex items-center gap-1 text-sm font-medium text-slate-600`}>
            {navItems.map(({ path, label }) => (
              <Link
                key={path}
                to={path}
                onClick={() => setIsOpen(false)}
                className={`rounded-full px-3 py-1.5 transition transition-colors ${
                  location.pathname === path
                    ? 'bg-amber-500 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900'
                    : 'hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900'
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {isOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 py-4">
          <div className="flex flex-col gap-2">
            {navItems.map(({ path, label }) => (
              <Link
                key={path}
                to={path}
                onClick={() => setIsOpen(false)}
                className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
                  location.pathname === path
                    ? 'bg-amber-500 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  )
}
