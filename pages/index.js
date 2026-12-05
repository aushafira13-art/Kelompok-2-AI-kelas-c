export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <div>
              <span className="text-lg font-bold tracking-tight">STOEFL</span>
              <span className="block text-xs text-slate-500">TOEFL ITP Adaptif</span>
            </div>
          </div>
          <span className="hidden text-sm font-medium text-slate-500 sm:block">
            Persiapan ujian Indonesia
          </span>
        </div>
      </header>

      {/* Hero */}
      <section className="py-12 sm:py-20 text-center">
        <div className="mx-auto max-w-3xl px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-4 py-1.5 text-sm font-medium text-indigo-700">
            <span className="text-base">🧠</span>
            TOEFL ITP Adaptif
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight sm:text-5xl">
            Tes TOEFL ITP yang{" "}
            <span className="bg-gradient-to-r from-indigo-600 to-sky-500 bg-clip-text text-transparent">
              menyesuaikan
            </span>{" "}
            dengan kemampuanmu
          </h1>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Letakkan diri kamu pada skala <strong className="font-semibold text-slate-900">310–677</strong>.
            Soal ikut bertambah atau berkurang sulitnya mengikuti titik akurasi
            (theta) kamu secara real-time.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="/placement"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Coba Placement Test Gratis
            </a>
            <a
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Lihat Dashboard
            </a>
            <a
              href="#cara"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Lihat Cara Kerja
            </a>
            <a
              href="/latihan"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-100 px-6 py-3 text-base font-semibold text-indigo-700 transition hover:bg-indigo-200"
            >
              Latihan Harian
            </a>
            <a
              href="/coach"
              className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white transition hover:bg-emerald-700"
            >
              Coach AI
            </a>
            <a
              href="/harga"
              className="inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-white px-6 py-3 text-base font-semibold text-indigo-700 transition hover:bg-indigo-50"
            >
              Lihat paket
            </a>
          </div>
          <p className="mt-4 text-sm text-slate-500">
            Tanpa login · Hasil dalam 10 menit · Estimasi skor + peta kelemahan
          </p>
        </div>
      </section>

      {/* Steps */}
      {/* Masalah */}
<section className="py-12 sm:py-16 bg-white">
  <div className="mx-auto max-w-5xl px-6">
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <h2 className="text-2xl font-bold sm:text-3xl">Masalah yang sering kamu alami</h2>
        <ul className="mt-4 space-y-3 text-slate-600">
          <li className="flex items-center gap-2"><span>•</span> Tes TOEFL mahal dan memakan waktu</li>
          <li className="flex items-center gap-2"><span>•</span> Takut gagal sebelum melihat skor sebenarnya</li>
          <li className="flex items-center gap-2"><span>•</span> Tidak tahu di mana lemah</li>
        </ul>
      </div>
      <div>
        <h2 className="text-2xl font-bold sm:text-3xl">Solusi STOEFL</h2>
        <ul className="mt-4 space-y-3 text-slate-600">
          <li className="flex items-center gap-2"><span>•</span> Tes adaptif yang menyesuaikan kesulitan</li>
          <li className="flex items-center gap-2"><span>•</span> Estimasi skor + peta kelemahan</li>
          <li className="flex items-center gap-2"><span>•</span> Target tracker</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section className="py-12 sm:py-16" id="cara">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">
            Cara kerja
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Ini yang kamu alami di setiap langkah
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Dua sistem bekerja together: pemilihan soal adaptif dan penilaian
            berbasis model Rasch/Elo.
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {[
              {
                n: "1",
                title: "Mulai tes singkat",
                desc: "15–20 soal dimulai dari tingkat kesulitan sedang. Kita coba cepat menangkap potensi awal kamu.",
              },
              {
                n: "2",
                title: "Soal ikut naik/turun kesulitan",
                desc: "Model Rasch/Elo memilih soal berikutnya yang paling dekat dengan theta kamu, jadi tekanan algoritma tetap wajar.",
              },
              {
                n: "3",
                title: "Dapatkan estimasi + peta",
                desc: "Skor estimasi berupa rentang (310–677), plus peta lemahana per topik, siap arahkan ke target kamu.",
              },
            ].map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <span className="text-2xl font-bold text-indigo-200">{s.n}</span>
                <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Fitur */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">
            Fitur yang akan kamu dapatkan
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Fitur unggulan</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "Placement adaptif", desc: "Soal menyesuaikan dengan kemampuanmu secara real-time." },
              { name: "Latihan harian", desc: "Bimbingan konsisten agar kamu terus berlatih setiap hari." },
              { name: "Prediksi skor", desc: "Estimasi skor dalam rentang 310–677, real-time." },
              { name: "Peta kelemahan", desc: "Visualisasi topik mana yang perlu kamu perkuat." },
              { name: "Target tracker", desc: "Lacak progres kamu terhadap target skor yang kamu setel." },
              { name: "Riwayat & analisis", desc: "Simpan setiap hasil dan lihat perkembangan jangka panjang." },
            ].map((f) => (
              <div key={f.name} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
                <h3 className="text-lg font-semibold">{f.name}</h3>
                <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 text-center">
            <a
              href="/latihan"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-100 px-5 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-200"
            >
              Mulai Latihan Harian →
            </a>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-12 sm:py-16 bg-slate-100">
        <div className="mx-auto max-w-5xl px-6">
          <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">
            Pricing
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Pilih paket yang sesuai
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "Gratis", price: "Rp0", desc: "Unlimited placement test, estimasi skor, peta kelemahan." },
              { name: "Pro", price: "Rp39.000/bulan", desc: "Latihan harian, prediksi skor, target tracker." },
              { name: "Sprint", price: "Rp69.000", desc: "Intensive 30-day program, prediksi resmi, prioritas dukungan." },
            ].map((p) => (
              <div key={p.name} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
                <span className="inline-block rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700">mode demo</span>
                <h3 className="mt-3 text-xl font-bold">{p.name}</h3>
                <p className="mt-2 text-2xl font-bold text-indigo-600">{p.price}</p>
                <p className="mt-2 text-xs text-slate-500">Institusi: Hubungi kami</p>
                <p className="mt-2 text-sm text-slate-600">{p.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 text-center">
            <a
              href="/harga"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Lihat paket
            </a>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-6">
          <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wider">FAQ</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Tanya Jawab</h2>
          <div className="mt-6 space-y-4 text-sm text-slate-600">
            {[
              { q: "Apakah ini tes TOEFL resmi?", a: "Tidak, ini estimasi adaptif, bukan tes resmi." },
              { q: "Berapa lama waktunya?", a: "Sekitar 10–15 menit." },
              { q: "Apakah saya harus login?", a: "Tidak, cukup kerjakan dan lihat hasil." },
              { q: "Apakah bisa dipakai di HP?", a: "Ya, situs ini responsif." },
              { q: "Bagaimana cara meningkatkan skor?", a: "Kerjakan latihan harian, fokus pada topik lemah, dan setel target." },
            ].map((faq) => (
              <div key={faq.q} className="rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold">{faq.q}</h3>
                <p className="mt-1 text-slate-600">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 sm:py-20 bg-indigo-600">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Siap lihat levelmu sekarang?
          </h2>
          <p className="mt-2 text-indigo-200">
            Ambil placement test gratis. Hasilnya langsung kamu pahami tanpa harus
            menunggu admin.
          </p>
          <a
            href="#tes"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-white px-6 py-3 text-base font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
          >
            Mulai Tes Gratis
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        STOEFL — prototype adaptif untuk persiapan TOEFL ITP. Ini estimasi, bukan
        jaminan hasil tes resmi.
      </footer>
    </div>
  );
}
