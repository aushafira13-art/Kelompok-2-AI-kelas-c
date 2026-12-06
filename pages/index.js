export default function Home() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <section className="bg-gradient-to-b from-white via-indigo-50/60 to-white">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center sm:py-24">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Belajar TOEFL jadi lebih mudah.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Latihan singkat, penjelasan Bahasa Indonesia, dan asisten AI yang mengenal progresmu.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4">
            <a
              href="/placement"
              className="w-full rounded-xl bg-indigo-600 px-6 py-3 text-center text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:w-auto"
            >
              Coba Placement Test Gratis
            </a>
            <a
              href="#langkah"
              className="text-sm font-medium text-indigo-700 underline-offset-4 transition hover:underline"
            >
              Lihat cara kerja
            </a>
          </div>
        </div>
      </section>

      {/* Pratinjau produk */}
      <section className="bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Pratinjau produk
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              Apa yang bisa kamu lihat
            </h2>
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            {/* Hasil tes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Hasil tes</h3>
              <p className="mt-4 text-3xl font-bold text-slate-900">420 - 480</p>
              <p className="mt-1 text-sm text-slate-600">Rentang skor estimasi</p>

              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm text-slate-600">
                    <span>Tenses</span>
                    <span>40%</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-2 w-[40%] rounded-full bg-indigo-500" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm text-slate-600">
                    <span>Vocabulary</span>
                    <span>60%</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-2 w-[60%] rounded-full bg-indigo-500" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm text-slate-600">
                    <span>Reading</span>
                    <span>75%</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-2 w-[75%] rounded-full bg-indigo-500" />
                  </div>
                </div>
              </div>
            </div>

            {/* Coach AI */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Coach AI</h3>
              <div className="mt-4 space-y-2">
                <div className="mr-8 max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2 text-sm text-slate-700">
                  Mulai dari simple present dan continuous.
                </div>
                <div className="ml-8 max-w-[85%] self-end rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-sm text-white">
                  Sulit membedakan tenses.
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-slate-600">Contoh tampilan</p>
        </div>
      </section>

      {/* Fitur */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Fitur
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              Tiga hal yang membantu kamu belajar
            </h2>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Tes adaptif</h3>
              <p className="mt-2 text-sm text-slate-600">Soal menyesuaikan kemampuanmu.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Penjelasan AI</h3>
              <p className="mt-2 text-sm text-slate-600">Bisa dibuat lebih sederhana.</p>
            </div>
            <a
              href="/coach"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <h3 className="text-lg font-semibold text-slate-900">Coach AI</h3>
              <p className="mt-2 text-sm text-slate-600">Tahu topik terlemahmu.</p>
            </a>
          </div>
        </div>
      </section>

      {/* Langkah */}
      <section id="langkah" className="scroll-mt-24 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Langkah
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Cara kerja singkat</h2>
          </div>

          <ol className="mt-8 grid gap-5 lg:grid-cols-3">
            <li className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <a href="/placement" className="block">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                  1
                </span>
                <h3 className="mt-3 font-semibold text-slate-900">Kerjakan tes singkat</h3>
              </a>
            </li>
            <li className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <a href="/dashboard" className="block">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                  2
                </span>
                <h3 className="mt-3 font-semibold text-slate-900">Lihat kelemahanmu</h3>
              </a>
            </li>
            <li className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <a href="/latihan" className="block">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                  3
                </span>
                <h3 className="mt-3 font-semibold text-slate-900">Latihan bersama AI</h3>
              </a>
            </li>
          </ol>
        </div>
      </section>

      {/* Ajakan harga */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Mulai gratis, upgrade kapan saja.
          </h2>
          <a
            href="/harga"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:w-auto"
          >
            Lihat paket
          </a>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">
            Pertanyaan umum
          </h2>
          <div className="mt-6 space-y-3">
            <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <summary className="cursor-pointer font-semibold text-slate-900">
                Apakah ini tes resmi?
              </summary>
              <p className="mt-2 text-sm text-slate-600">
                Bukan, ini alat latihan tanpa sertifikat.
              </p>
            </details>
            <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <summary className="cursor-pointer font-semibold text-slate-900">
                Apakah ini gratis?
              </summary>
              <p className="mt-2 text-sm text-slate-600">
                Ada paket gratis dengan batas harian.
              </p>
            </details>
            <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <summary className="cursor-pointer font-semibold text-slate-900">
                Seberapa akurat skornya?
              </summary>
              <p className="mt-2 text-sm text-slate-600">
                Skor adalah estimasi, bukan jaminan.
              </p>
            </details>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-5xl px-6 text-center text-sm text-slate-600">
          STOEFL adalah alat latihan, bukan penyelenggara tes resmi. Skor hanya estimasi.
        </div>
      </footer>
    </div>
  );
}
