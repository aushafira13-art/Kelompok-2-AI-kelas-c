import Head from 'next/head';

const contactEmail =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'isi-email@contoh.com';

export default function Kontak() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Head>
        <title>Kontak &amp; Bantuan | STOEFL</title>
      </Head>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <a
          href="/"
          className="text-sm font-semibold text-indigo-700 underline transition hover:text-indigo-800"
        >
          ← Beranda
        </a>

        <h1 className="mt-4 text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
          Kontak &amp; Bantuan
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Hubungi kami melalui email dukungan di bawah untuk pertanyaan tentang akun, paket, pembayaran, atau data pribadi.
        </p>

        <div className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 sm:p-6">
          <p className="text-sm font-semibold text-indigo-900">Email dukungan</p>
          <a
            href={`mailto:${contactEmail}`}
            className="mt-1 block break-all text-lg font-bold text-indigo-700 underline transition hover:text-indigo-800"
          >
            {contactEmail}
          </a>
          <p className="mt-2 text-sm text-indigo-900">
            Jam balasan: 1-3 hari kerja.
          </p>
        </div>

        <div className="mt-4 space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">Jam layanan</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Senin-Jumat, 08.00-17.00 WIB. Email dapat dikirim di luar jam layanan, dan balasan akan dilakukan pada 1-3 hari kerja.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Hal yang bisa ditanyakan
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              <li>Pendaftaran, login, dan penghapusan akun.</li>
              <li>Paket, harga, dan permintaan pengembalian dana.</li>
              <li>Pertanyaan tentang latihan, penjelasan, atau Coach AI.</li>
              <li>Privasi dan data pribadi Anda.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">Tips saat menghubungi</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Sertakan email akun Anda dan jelaskan singkat masalahnya. Jangan mengirim kata sandi atau data pribadi yang tidak diperlukan.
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