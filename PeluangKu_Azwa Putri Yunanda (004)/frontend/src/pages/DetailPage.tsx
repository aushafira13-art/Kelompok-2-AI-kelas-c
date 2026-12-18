import { useEffect, useState } from 'react'
import PageContainer from '../components/PageContainer'
import { useParams } from 'react-router-dom'

interface Opportunity {
  id: string
  company_id: string
  title: string
  category: string
  company_name: string
  location: string
  is_remote: number
  field: string
  payment_type: string
  payment_type_label: string
  description: string
  requirements: string
  deadline: string
  verified: number
  created_at: string
  updated_at: string
  company_name_joined: string
  is_verified: boolean
  risk_score: number
}

export default function DetailPage() {
  const { id } = useParams<{ id: string }>()
  const [opp, setOpp] = useState<Opportunity | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) {
      setError('ID peluang tidak ditemukan')
      setLoading(false)
      return
    }
    fetch(`/api/opportunities/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.ok || !data.data) {
          setError(data.error || 'Peluang tidak ditemukan')
          setOpp(null)
        } else {
          setOpp(data.data)
        }
        setLoading(false)
      })
      .catch(() => {
        setError('Gagal memuat detail peluang')
        setOpp(null)
        setLoading(false)
      })
  }, [id])

  if (loading && !error) {
    return (
      <PageContainer>
        <main>
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:px-8 md:py-14">
            <p className="text-slate-500">Memuat...</p>
          </div>
        </main>
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <main>
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:px-8 md:py-14">
            <p className="text-red-600">{error}</p>
            <a href="/cari" className="text-amber-600 hover:underline mt-2 block">← Kembali ke Cari Peluang</a>
          </div>
        </main>
      </PageContainer>
    )
  }

  if (!opp) {
    return (
      <PageContainer>
        <main>
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:px-8 md:py-14">
            <p className="text-slate-500">Peluang tidak ditemukan.</p>
          </div>
        </main>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <main>
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:px-8 md:py-14">
          <h1 className="text-2xl font-bold text-slate-900">{opp.title}</h1>
          <p className="text-slate-600">{opp.company_name}</p>
          <p className="text-slate-500">{opp.location}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
              {opp.payment_type_label}
            </span>
            {opp.is_verified ? (
              <span className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded ml-2">
                Verified
              </span>
            ) : (
              <span className="inline-block bg-red-100 text-red-800 text-xs px-2 py-1 rounded ml-2">
                Not verified
              </span>
            )}
            <span className="inline-block bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded ml-2">
              Risk score: {opp.risk_score}
            </span>
          </div>
          <div className="mt-4">
            <h2 className="font-bold text-slate-900">Description</h2>
            <p className="text-slate-600">{opp.description}</p>
          </div>
          <div className="mt-4">
            <h2 className="font-bold text-slate-900">Requirements</h2>
            <p className="text-slate-600">{opp.requirements}</p>
          </div>
        </div>
      </main>
    </PageContainer>
  )
}