import { useState, useCallback, useMemo, useEffect } from 'react'
import PageContainer from '../components/PageContainer'
import { Link } from 'react-router-dom'

export type PaymentType = 'Magang' | 'MBKM' | 'Part-time' | 'Beasiswa' | 'Lomba' | 'Kegiatan Kampus'
export type OrderBy = 'relevance' | 'deadline-asc' | 'deadline-desc' | 'pay-high' | 'pay-low'

interface Opportunity {
  id: string
  title: string
  company: string
  location: string
  is_remote: boolean
  field: string
  payment_type: PaymentType
  deadline: string
  status: 'verified' | 'needs-clarification' | 'suspicious'
  description: string
  category: string[]
}

interface ApiResponse {
  ok: boolean
  data: Opportunity[]
  total: number
  page: number
  limit: number
  pages: number
}

interface FilterData {
  ok: boolean
  categories: [string, number][]
  fields: [string, number][]
  locations: [string, number][]
}

function parsePaymentType(raw: string): PaymentType {
  const v = raw.trim()
  if (v === 'Part-time') return 'Part-time'
  if (v === 'Beasiswa') return 'Beasiswa'
  if (v === 'Lomba') return 'Lomba'
  if (v === 'Kegiatan Kampus') return 'Kegiatan Kampus'
  if (v === 'MBKM') return 'MBKM'
  return 'Magang'
}

export default function CariPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [location, setLocation] = useState<string | null>(null)
  const [isRemote, setIsRemote] = useState<boolean | null>(null)
  const [field, setField] = useState<string | null>(null)
  const [paymentType, setPaymentType] = useState<PaymentType | null>(null)
  const [orderBy, setOrderBy] = useState<OrderBy | null>(null)

  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filterData, setFilterData] = useState<FilterData | null>(null)

  useEffect(() => {
    fetch('/api/opportunities/filters')
      .then((res) => res.json())
      .then((data: FilterData) => {
        if (data.ok) {
          setFilterData(data)
        }
      })
      .catch(() => {})
  }, [])

  const params = useMemo(() => {
    const p = new URLSearchParams()
    if (search.trim()) p.set('search', search.trim())
    if (category) p.set('category', category)
    if (location) p.set('location', location)
    if (isRemote !== null) p.set('is_remote', String(isRemote))
    if (field) p.set('field', field)
    if (paymentType) p.set('payment_type', paymentType)
    if (orderBy) p.set('order_by', orderBy)
    return p
  }, [search, category, location, isRemote, field, paymentType, orderBy])

  const fetchOpportunities = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = params.toString()
      const url = qs ? `/api/opportunities?${qs}` : '/api/opportunities'
      const res = await fetch(url)
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.error || `HTTP ${res.status}`)
      }
      const data = (await res.json()) as ApiResponse
      setOpportunities(data.data ?? [])
      setTotal(data.total ?? 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [params])

  useEffect(() => {
    fetchOpportunities()
  }, [fetchOpportunities])

  const runSearch = useCallback(() => {
    fetchOpportunities()
  }, [fetchOpportunities])

  const resetFilters = useCallback(() => {
    setSearch('')
    setCategory(null)
    setLocation(null)
    setIsRemote(null)
    setField(null)
    setPaymentType(null)
    setOrderBy(null)
    fetchOpportunities()
  }, [fetchOpportunities])

  return (
    <PageContainer>
      <>
        <section className="bg-slate-50 py-8 md:py-10">
          <div className="mx-auto max-w-6xl px-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-2xl font-serif text-slate-900 md:text-3xl">
                  Cari Peluang
                </h1>
                <p className="text-sm text-slate-500">
                  {total > 0 && <span>{total} peluang ditemukan.</span>}
                  <span className="hidden text-xs text-slate-400 sm:inline">, data kampus, contoh demo.</span>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100"
                >
                  Reset semua filter
                </button>
                <button
                  type="button"
                  onClick={runSearch}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-700"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="2" />
                    <path d="M10.5 10.5 L14 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                  </svg>
                  Cari
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-white p-4 md:gap-6 md:p-5">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari judul, perusahaan, atau bidang…"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
                <button
                  type="button"
                  onClick={runSearch}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
                >
                  Cari
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Kategori</label>
                  <select
                    value={category ?? ''}
                    onChange={(e) => setCategory(e.target.value || null)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="">Semua kategori</option>
                    {(filterData?.categories ?? []).map(([value, count]) => (
                      <option key={value} value={value}>{value} ({count})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600">Lokasi</label>
                  <input
                    type="text"
                    value={location ?? ''}
                    onChange={(e) => setLocation(e.target.value || null)}
                    placeholder="Contoh: Tembalang, Online, Kroya"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600">Bidang</label>
                  <select
                    value={field ?? ''}
                    onChange={(e) => setField(e.target.value || null)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="">Semua bidang</option>
                    {(filterData?.fields ?? []).map(([value, count]) => (
                      <option key={value} value={value}>{value} ({count})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600">Jenis bayaran</label>
                  <select
                    value={paymentType ?? ''}
                    onChange={(e) => setPaymentType(parsePaymentType(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="">Semua bayaran</option>
                    <option value="Magang">Magang</option>
                    <option value="MBKM">MBKM</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Beasiswa">Beasiswa</option>
                    <option value="Lomba">Lomba</option>
                    <option value="Kegiatan Kampus">Kegiatan Kampus</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-600">Remote / Onsite</span>
                  <div className="flex gap-3">
                    <label className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name="is_remote"
                        value="true"
                        checked={isRemote === true}
                        onChange={() => setIsRemote(true)}
                      />
                      Hanya remote
                    </label>
                    <label className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name="is_remote"
                        value="false"
                        checked={isRemote === false}
                        onChange={() => setIsRemote(false)}
                      />
                      Hanya onsite
                    </label>
                    <label className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name="is_remote"
                        value=""
                        checked={isRemote === null}
                        onChange={() => setIsRemote(null)}
                      />
                      Semua
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600">Urutkan</label>
                  <select
                    value={orderBy ?? ''}
                    onChange={(e) => setOrderBy(e.target.value as OrderBy | null)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="">Relevansi</option>
                    <option value="deadline-asc">Deadline terdekat</option>
                    <option value="deadline-desc">Deadline terlama</option>
                    <option value="pay-low">Bayaran terendah</option>
                    <option value="pay-high">Bayaran tertinggi</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {loading && !error && (
            <div className="flex justify-center">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-amber-500" />
            </div>
          )}

          {!loading && !error && opportunities.length === 0 && !total && (
            <p className="mt-4 text-sm text-slate-500">Ketik keyword atau pilih filter untuk mulai.</p>
          )}

          {!loading && !error && opportunities.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {opportunities.map((opp) => (
                <Link
                  key={opp.id}
                  to={`/detail/${opp.id}`}
                  className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md hover:from-slate-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-serif text-lg text-slate-900">{opp.title}</h3>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        opp.status === 'verified'
                          ? 'bg-emerald-100 text-emerald-700'
                          : opp.status === 'needs-clarification'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {opp.status === 'verified'
                        ? 'Terverifikasi (contoh)'
                        : opp.status === 'needs-clarification'
                        ? 'Perlu klarifikasi'
                        : '🚩 Mencurigakan'}
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-slate-600">{opp.description}</p>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      {opp.company}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      {opp.location}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      {opp.is_remote ? 'Remote' : 'Onsite'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      {opp.field}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                      {opp.payment_type}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                      ⏰ {opp.deadline}
                    </span>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                      onClick={() => alert(`Simpan ${opp.title} (demo)`)}
                    >
                      💾 Simpan
                    </button>
                    <button
                      type="button"
                      className="flex-1 rounded-lg border border-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                      onClick={() => alert(`Laporkan ${opp.title} (demo)`)}
                    >
                      🚩 Laporkan
                    </button>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </>
    </PageContainer>
  )
}