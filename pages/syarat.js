import Head from 'next/head';
import { PLANS } from '../src/lib/plans';
import { CONTACT_EMAIL } from '../src/lib/site';

const planRows = ['free', 'pro', 'sprint'].map((key) => {
  const plan = PLANS[key];

  return {
    name: plan.name,
    price: plan.price === 0 ? 'Rp0' : `Rp${plan.price.toLocaleString('id-ID')}`,
    duration: plan.durationDays > 0 ? `${plan.durationDays} hari` : 'Gratis',
  };
});

export default function Syarat() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Head>
        <title>Syarat &amp; Ketentuan | STOEFL</title>
      </Head>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <a
          href="/"
          className="text-sm font-semibold text-indigo-700 underline transition hover:text-indigo-800"
        >
          ← Beranda
        </a>

        <h1 className="mt-4 text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
          Syarat &amp; Ketentuan
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Terakhir diperbarui: 11 Desember 2026.
        </p>

        <div className="mt-6 space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Layanan dan batasan
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              STOEFL adalah alat latihan TOEFL, bukan penyelenggara tes resmi dan tanpa sertifikat. Skor yang ditampilkan hanya estimasi dan tidak dijamin sama dengan hasil tes resmi. Dengan kata lain, skor hanya estimasi dan penjelasan AI bisa keliru.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Penjelasan AI dan jawaban dari asisten dapat keliru. Gunakan materi dan arah dari sumber resmi, serta periksa kembali jawaban sebelum memakainya.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">Paket, harga, dan durasi</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Harga dan durasi paket di bawah mengikuti data di <code>src/lib/plans.js</code>. Paket Gratis, Pro, dan Sprint hanya untuk latihan di STOEFL.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left">
                    <th className="py-2 pr-4 font-semibold text-slate-900">Paket</th>
                    <th className="py-2 pr-4 font-semibold text-slate-900">Harga</th>
                    <th className="py-2 font-semibold text-slate-900">Durasi</th>
                  </tr>
                </thead>
                <tbody>
                  {planRows.map((row) => (
                    <tr
                      key={row.name}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {row.name}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{row.price}</td>
                      <td className="py-3 text-slate-700">{row.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Pengembalian dana untuk produk digital
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Pengembalian dapat diajukan dalam 7 hari bila akses belum dipakai, hubungi{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-indigo-700 underline">
                {CONTACT_EMAIL}
              </a>{' '}
              atau halaman Kontak.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Larangan penggunaan
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Pengguna dilarang menyalahgunakan layanan, misalnya melakukan tindakan merugikan pihak lain, membajak atau mengubah layanan, mengakses tanpa izin, atau menggunakan data dengan cara yang melanggar hukum.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">Perubahan dan kontak</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Syarat &amp; Ketentuan dapat diubah kapan saja. Pertanyaan atau permintaan pengembalian dapat dikirim ke{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-indigo-700 underline">
                {CONTACT_EMAIL}
              </a>{' '}
              atau melalui halaman Kontak.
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