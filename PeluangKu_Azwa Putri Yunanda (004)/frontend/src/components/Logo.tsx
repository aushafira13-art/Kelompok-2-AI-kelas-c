import { Link } from 'react-router-dom'

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`flex items-center gap-2 text-lg font-serif font-semibold transition hover:text-amber-600 ${className}`} aria-label="PeluangKu home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path d="M9 1 L16 8 L9 15 L2 8 Z" fill="#f59e0b" />
          <circle cx="9" cy="16.5" r="2" fill="#f59e0b" />
        </svg>
      </span>
      <span className="text-lg font-serif font-semibold tracking-tight text-slate-900">
        Peluang<span className="text-amber-500">Ku</span>
      </span>
    </Link>
  )
}
