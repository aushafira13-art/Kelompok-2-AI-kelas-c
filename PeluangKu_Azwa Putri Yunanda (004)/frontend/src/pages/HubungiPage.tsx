import { useState } from 'react'
import PageContainer from '../components/PageContainer'

export default function HubungiPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [paket, setPaket] = useState('basic')
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('submitting')
    // Simulasi POST /api/reports
    setTimeout(() => {
      setStatus('success')
      setName('')
      setEmail('')
      setMessage('')
    }, 800)
  }

  return (
    <PageContainer>
      <main>
        <h1 className="text-3xl font-serif text-slate-900">Hubungi Tim</h1>
        <p className="mt-2 text-slate-500">
          Pilih paket untuk mendapatkan informasi lebih lanjut. Formulir ini adalah
          "Formulir ini mode demo: pesan tidak dikirim."
        </p>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">Paket</span>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaket('basic')}
                className={`px-4 py-2 rounded-xl border text-sm font-semibold transition ${
                  paket === 'basic'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Perusahaan Basic
              </button>
              <button
                type="button"
                onClick={() => setPaket('boost')}
                className={`px-4 py-2 rounded-xl border text-sm font-semibold transition ${
                  paket === 'boost'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Perusahaan Boost
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700">Nama</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                placeholder="Nama lengkap"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                placeholder="email@contoh.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Pesan</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                placeholder="Tuliskan pesan Anda..."
              />
            </div>
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {status === 'submitting' ? 'Mengirim...' : 'Kirim pesan (demo)'}
            </button>
            {status === 'success' && (
              <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                ✅ Terima kasih! Pesan Anda telah dikirim (mode demo).
              </div>
            )}
            <p className="text-xs text-slate-400">
              * {status === 'submitting' ? 'Formulir ini mode demo: pesan tidak dikirim.' : 'Formulir ini mode demo: pesan tidak dikirim.'}
            </p>
          </form>
        </div>
      </main>
    </PageContainer>
  )
}