import { Link } from 'react-router-dom'
import { PACKAGES } from '../data/plans'

export default function LandingPage() {
  return (
    <>
      <main>
        {/* ---------- Hero ---------- */}
        <section className="relative overflow-hidden bg-slate-900 pb-16 pt-14 md:pb-20 md:pt-18 scroll-mt-16">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.18),transparent_60%)]" />
          <div className="relative mx-auto max-w-6xl px-5 text-center z-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold tracking-wide text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Platform karier & kegiatan kampus
            </span>

            <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-serif leading-tight text-white sm:text-4xl md:text-5xl">
              Temukan, siapkan, dan raih peluangmu di FEB Undip, Tembalang
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-base text-slate-300 md:text-lg">
              Gulirkan magang, MBKM, part-time, beasiswa, lomba, dan kegiatan
              kampus yang cocok buatmu. <span className="text-amber-400">Gratis</span>
              {' '}untuk fitur dasar.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/cari"
                className="inline-flex justify-center items-center rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-400"
              >
                Cari Peluang Sekarang
              </Link>
              <Link
                to="/bantuan"
                className="inline-flex justify-center items-center rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 hover:border-white/40"
              >
                Lihat Cara Kerja
              </Link>
            </div>

            <dl className="mt-10 mx-auto max-w-lg divide-y divide-slate-700/60 text-sm text-slate-300">
              <div className="flex justify-between py-2">
                <dt>Peluang tersedia</dt>
                <dd className="text-amber-400" id="total-opportunities">24</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt>Harga</dt>
                <dd className="text-amber-400">Gratis untuk fitur dasar</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* ---------- Proposisi nilai ---------- */}
        <section className="bg-white py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                Proposisi nilai
              </span>
              <h2 className="mt-2 text-2xl font-serif text-slate-900 md:text-3xl">
                Perpaduan kampus, industri, dan pengembangan diri
              </h2>
            </div>

            <ul className="mt-6 grid gap-4 text-sm text-slate-600 md:grid-cols-3">
              {[
                'Data dari mitra kampus, industri, dan donatur.',
                'Fokus sesuai profil, minat, dan jadwal.',
                'Penting: data demo, status placeholder.',
              ].map((head) => (
                <li key={head} className="rounded-xl border border-slate-200 p-4">
                  <dt className="font-semibold text-slate-900">{head}</dt>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- Cara kerja 3 langkah ---------- */}
        <section id="cara-kerja" className="bg-slate-50 py-12 md:py-16 scroll-mt-24">
          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                Cara kerja
              </span>
              <h2 className="mt-2 text-2xl font-serif text-slate-900 md:text-3xl">
                Tiga langkah untuk menjamin langkahmu berikutnya
              </h2>
            </div>

            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                {
                  n: '1',
                  title: 'Cari & filter',
                  body: 'Telusuri peluang dengan filter kategori, lokasi, remote atau onsite, bidang, dan deadline.',
                },
                {
                  n: '2',
                  title: 'Siapkan diri',
                  body: 'Pakai CV format FEB Undip, siapkan portofolio, dan latih simulasi wawancara.',
                },
                {
                  n: '3',
                  title: 'Terapkan & ikuti',
                  body: 'Kirim lamaran, dapat feedback otomatis, dan ikuti progress peluangmu di dashboard.',
                },
              ].map(({ n, title, body }) => (
                <li key={title} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <span className="absolute -top-3.5 left-6 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                    {n}
                  </span>
                  <h3 className="text-lg font-serif text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------- Fitur utama ---------- */}
        <section className="bg-white py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mt-6 flex flex-col items-start justify-between gap-4 md:flex-row md:flex-wrap">
              <div className="max-w-2xl">
                <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  Fitur utama
                </span>
                <h2 className="text-2xl font-serif text-slate-900 md:text-3xl">
                  Semuanya dalam satu tempat
                </h2>
              </div>
              <Link
                to="/cari"
                className="text-sm font-semibold text-slate-900 transition hover:text-amber-600"
              >
                Buka pilihan lengkap  →
              </Link>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: '🔍', title: 'Pencarian & filter presisi', body: 'Kategori, lokasi, remote/onsite, bidang, jenis bayaran, serta deadline.' },
                { icon: '🛡️', title: 'Autentik & aman', body: 'Verifikasi manual, badge statuses, dan laporan penipuan; terpusat di satu tempat.' },
                { icon: '📄', title: 'Siapkan lamaran otomatis', body: 'CV DIY + portofolio siap kirim dalam satu klik.' },
                { icon: '🎤', title: 'Simulasi wawancara', body: 'Latihan berbasis skenario dengan umpan balik otomatis.' },
                { icon: '📊', title: 'Tracking progress', body: 'Lihat daftar yang sudah diterapkan dari satu dashboard.' },
                { icon: '🤝', title: 'Tim lomba & pengabdian', body: 'Kegiatan kampus, magang kerja, dan program kemahasiswaan lainnya.' },
              ].map(({ icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <span className="text-2xl">{icon}</span>
                  <h3 className="mt-3 font-serif text-lg text-slate-900">{title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Anti-penipuan ---------- */}
        <section className="bg-slate-900 py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <span className="text-xs font-semibold tracking-widest text-amber-400 uppercase">
                  Anti-penipuan
                </span>
                <h2 className="mt-2 text-2xl font-serif text-white md:text-3xl">
                  Masih banyak yang menawarkan peluang palsu
                </h2>
                <p className="mt-3 text-sm text-slate-300 md:text-base">
                  Data di situs ini masih contoh untuk demo. Di dunia nyata, selalu cek ulang setiap peluang. Ini panduan singkat agar kamu tidak jadi korban.
                </p>

                <ul className="mt-5 space-y-3 text-sm text-slate-300">
                  <li className="flex gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 font-bold text-amber-400">!</span>
                    <span>
                      <strong>Jangan bayar</strong>, tidak ada biaya yang wajib. Baik itu admin, platform, atau "commitment fee".
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 font-bold text-amber-400">!</span>
                    <span>
                      <strong>Jangan beri akun</strong>; jangan membantu login email, WhatsApp, atau troli.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 font-bold text-amber-400">!</span>
                    <span>
                      <strong>Jangan bagikan kartu kredit</strong>; toko atau platform mustahil meminta ini.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-700/60 bg-slate-800 p-5">
                <h3 className="font-serif text-amber-300 text-lg">
                  Ciri penipuan yang umum
                </h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
                  <li>Minta uang transfer atau uang elektronik.</li>
                  <li>Klaim "laris tanpa wawancara" atau "instan".</li>
                  <li>Pengiriman data pribadi atau password.</li>
                  <li>Pekerjaan harian dengan iming-iming bayaran besar yang meminta biaya di awal.</li>
                </ul>
                <Link
                  to="/lapor"
                  className="mt-5 block rounded-xl border border-white/40 bg-white/10 px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  🚩 Laporkan peluang mencurigakan
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Harga ringkas ---------- */}
        <section className="bg-white py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-5">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
                Harga & paket
              </span>
              <h2 className="mt-2 text-2xl font-serif text-slate-900 md:text-3xl">
                Gratis untuk mahasiswa; layanan ekstra ada untuk kampus & perusahaan
              </h2>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PACKAGES.map((p) => (
                <div key={p.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex-1">
                    <h3 className="font-serif text-lg text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-500">{p.price}</p>
                    <ul className="mt-3 space-y-1 text-sm text-slate-600">
                      {p.features.map((f) => (
                        <li key={f} className="flex justify-start gap-2">
                          <span className="text-amber-500">✓</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    to={p.buttonHref}
                    className={`mt-4 block rounded-xl px-4 py-2 text-center text-sm font-semibold text-white transition hover:opacity-90 ${
                      p.planType === 'lanjutan'
                        ? 'bg-amber-500 hover:bg-amber-400'
                        : 'bg-slate-900 hover:bg-slate-700'
                    }`}
                  >
                    {p.buttonLabel}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section className="bg-slate-50 py-12 md:py-16">
          <div className="mx-auto max-w-3xl px-5">
            <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase">
              FAQ
            </span>
            <h2 className="mt-2 text-2xl font-serif text-slate-900 md:text-3xl">
              Pertanyaan yang sering diajukan
            </h2>

            <div className="mt-6 space-y-3">
              {[
                { q: 'Apakah PeluangKu gratis?', a: 'Ya, untuk mahasiswa. Banyak fitur dasar bisa langsung digunakan tanpa biaya.' },
                { q: 'Data dari mana?', a: 'Dari mitra kampus, industri, donatur, dan daftar terbuka. Beberapa data mungkin placeholder.' },
                { q: 'Apakah ini AI?', a: 'Ada matching berbasis aturan yang diproses di server. Penjelasan langkah lebih lanjut akan ditambahkan pada bagian berikutnya.' },
                { q: 'Bisakah saya melaporkan peluang mencurigakan?', a: 'Bisa, lewat tombol "🚩 Laporkan" di setiap kartu peluang atau di halaman Anti-penipuan.' },
                { q: 'Bisakah saya mengajukan peluang?', a: 'Segera hadir. Data contoh untuk demo. (Lihat README.)' },
              ].map(({ q, a }) => (
                <details
                  key={q}
                  className="rounded-xl border border-slate-200 bg-white p-4 open:shadow-sm"
                >
                  <summary className="flex justify-between items-center font-semibold text-slate-900 cursor-pointer">
                    {q}
                    <span className="text-slate-400">▾</span>
                  </summary>
                  <p className="mt-2 text-sm text-slate-600">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- CTA ---------- */}
        <section className="bg-slate-900 py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-5 text-center">
            <h2 className="text-2xl font-serif text-white md:text-3xl">
              Mulai cari peluangmu sekarang
            </h2>
            <p className="mt-3 text-sm text-slate-300 md:text-base">
              Gratis, cepat, dan tanpa kendala. Cari, filter, dan terapkan sekarang.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/cari"
                className="inline-flex justify-center items-center rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-400"
              >
                Cari Peluang Sekarang
              </Link>
              <Link
                to="/cocokkan"
                className="inline-flex justify-center items-center rounded-xl border border-amber-500 bg-amber-500/10 px-6 py-3 text-sm font-semibold text-amber-700 transition hover:bg-amber-500/20"
              >
                Cocokkan Aku
              </Link>
              <Link
                to="/bantuan"
                className="inline-flex justify-center items-center rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 hover:border-white/40"
              >
                Baca panduan
              </Link>
            </div>
            <p className="mt-3 text-sm text-slate-300 md:text-base">
              Data contoh untuk demo.
            </p>
          </div>
        </section>
      </main>
    </>
  )
}