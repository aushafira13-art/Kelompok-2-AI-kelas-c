import { useState } from 'react'
import PageContainer from '../components/PageContainer'

const CATEGORIES = [
  'Magang',
  'MBKM',
  'Part-time',
  'Beasiswa',
  'Lomba',
  'Kegiatan Kampus',
]

const SKILLS = [
  'Python', 'JavaScript', 'React', 'Java', 'PHP', 'Kotlin', 'SQL',
  'CSS', 'HTML', 'Docker', 'Linux', 'Git', 'Figma', 'Data Analysis', 'Machine Learning',
]

export default function CocokkanPage() {
  const [major, setMajor] = useState('')
  const [semester, setSemester] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [interests, setInterests] = useState<string[]>([])
  const [availability, setAvailability] = useState<string[]>(['offline'])
  const [result, setResult] = useState<{ id: string; title: string; category: string; score: number; reasons: string[]; ai?: boolean }[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const toggle = <T,>(_list: T[], value: T, setlist: React.Dispatch<React.SetStateAction<T[]>>) => {
    setlist((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const res = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: { major, semester, skills, interests, availability } }),
      })
      const data = await res.json()
      if (!res.ok || !data.matches) {
        setError(data.error || 'Pencocokan gagal')
        setResult(null)
        return
      }
      setResult(data.matches)
    } catch {
      setError('Koneksi bermasalah. Coba lagi.')
      setResult(null)
    }
  }

  return (
    <PageContainer>
      <main>
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:px-8 md:py-14">
          <h1 className="text-2xl font-serif text-slate-900">Cocokkan Aku</h1>
          <p className="mt-2 text-sm text-slate-500">Isi profilmu, kita cari peluang yang cocok.</p>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6"
          >
            {/* Jurusan & Semester */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Jurusan <span className="text-amber-500">*</span>
              </label>
              <input
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder="Contoh: Teknik Informatika"
                className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Semester <span className="text-amber-500">*</span>
              </label>
              <input
                type="number"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="Contoh: 3"
                min={1}
                className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>

            {/* Skill */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Skill <span className="text-amber-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {SKILLS.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggle(skills, skill, setSkills)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      skills.includes(skill)
                        ? 'bg-amber-500 text-slate-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">{skills.length} skill terpilih</p>
            </div>

            {/* Kategori */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Kategori minat <span className="text-amber-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggle(interests, cat, setInterests)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      interests.includes(cat)
                        ? 'bg-amber-500 text-slate-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Hari kosong */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Hari kosong <span className="text-amber-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggle(availability, day, setAvailability)}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      availability.includes(day)
                        ? 'bg-amber-500 text-slate-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {availability.filter((d) => d !== 'offline').join(', ')}
              </p>
            </div>

            {/* Tombol */}
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 px-6 py-3 font-semibold text-slate-900 transition hover:bg-amber-400"
            >
              Cari yang cocok
            </button>
          </form>

          {result && result.length > 0 && (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-serif text-slate-900">Hasil cocokan</h2>
              <ul className="space-y-3">
                {result.map((m) => (
                  <li key={m.id} className="rounded-xl border border-slate-100 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-semibold text-slate-800">{m.title}</h3>
                      <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                        {m.score}/100
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">Kategori: {m.category}</p>
                    <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
                      {m.reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                    {m.ai !== false && (
                      <span className="mt-2 inline-block rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700">
                        {m.ai === true ? 'Dijelaskan AI' : 'Penjelasan otomatis'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </main>
    </PageContainer>
  )
}