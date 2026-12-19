import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import LandingPage from './pages/LandingPage'
import CariPage from './pages/CariPage'
import DetailPage from './pages/DetailPage'
import CocokkanPage from './pages/CocokkanPage'
import HargaPage from './pages/HargaPage'
import CheckoutPage from './pages/CheckoutPage'
import StatusPembayaranPage from './pages/StatusPembayaranPage'
import LaporPage from './pages/LaporPage'
import HubungiPage from './pages/HubungiPage'
import BantuanPage from './pages/BantuanPage'
import NotFoundPage from './pages/NotFoundPage'
import { Component, type ErrorInfo } from 'react'

// Simple error boundary: catches errors in child tree
class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): { hasError: boolean; error: Error | null } {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('PelanguKu error:', error, info)
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
          <h1 className="text-2xl font-serif text-slate-800">Terjadi kesalahan</h1>
          <p className="mt-2 text-sm text-slate-500">
            Halaman bermasalah. Muat ulang atau coba kembali ke beranda.
          </p>
          <button
            type="button"
            onClick={() => {
              window.location.href = '/'
            }}
            className="mt-4 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            Kembali ke Beranda
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/cari" element={<CariPage />} />
            <Route path="/cocokkan" element={<CocokkanPage />} />
            <Route path="/detail/:id" element={<DetailPage />} />
            <Route path="/harga" element={<HargaPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/status-pembayaran" element={<StatusPembayaranPage />} />
            <Route path="/hubungi" element={<HubungiPage />} />
            <Route path="/lapor" element={<LaporPage />} />
            <Route path="/bantuan" element={<BantuanPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
