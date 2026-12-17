import Head from 'next/head';
import { CONTACT_EMAIL } from '../src/lib/site';

export default function Privasi() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Head>
        <title>Kebijakan Privasi | STOEFL</title>
      </Head>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <a
          href="/"
          className="text-sm font-semibold text-indigo-700 underline transition hover:text-indigo-800"
        >
          ← Beranda
        </a>

        <h1 className="mt-4 text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
          Kebijakan Privasi
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Terakhir diperbarui: 11 Desember 2026.
        </p>

        <div className="mt-6 space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Data yang disimpan
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Kami menyimpan nama, email, hash password, riwayat latihan, dan hasil latihan untuk memberikan layanan akun dan kontak Anda.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">Tujuan penggunaan</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Data dipakai untuk mengautentikasi akun, menyimpan progres latihan, mengelola paket dan akses, serta memberikan dukungan. Kami tidak memakai data untuk tujuan lain tanpa dasar yang sah.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Data ke penyedia AI
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Teks soal dan pesan Coach dikirim ke penyedia AI Google Gemini untuk menghasilkan jawaban dan penjelasan. Jangan menulis data pribadi dalam pesan, karena pesan tersebut diproses oleh penyedia AI.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Kami tidak menjual data; data tidak dijual dan tidak diperjualbelikan. Kami hanya membagikan data kepada penyedia layanan yang dipakai untuk menjalankan STOEFL atau menurut kewajiban hukum.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Penghapusan akun dan data
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Anda dapat meminta penghapusan akun dan data pribadi melalui{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-indigo-700 underline">
                {CONTACT_EMAIL}
              </a>{' '}
              atau halaman Kontak. Kami akan memproses permintaan sesuai kebijakan dan kewajiban yang berlaku.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">Perubahan</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Kebijakan Privasi ini dapat diperbarui sewaktu-waktu. Versi terbaru akan dipublikasikan di halaman ini.
            </p>
          </section>
        </div>

        <footer className="mt-8 border-t border-slate-200 py-6">
          <nav className="flex flex-wrap items-center justify-center gap-4 text-sm font-medium">
            <a href="/" className="text-indigo-700 underline transition hover:text-indigo-800">
              Beranda
            </a>
            <a href="/syarat" className="text-indigo-700 underline transition hover:text-indigo-800">
              Syarat
            </a>
            <a href="/privasi" className="text-indigo-700 underline transition hover:text-indigo-800">
              Privasi
            </a>
            <a href="/kontak" className="text-indigo-700 underline transition hover:text-indigo-800">
              Kontak
            </a>
          </nav>
        </footer>
      </main>
    </div>
  );
}