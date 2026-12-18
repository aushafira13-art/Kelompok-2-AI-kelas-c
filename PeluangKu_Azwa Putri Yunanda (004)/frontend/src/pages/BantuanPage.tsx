import { Link } from 'react-router-dom'
import PageContainer from '../components/PageContainer'

export default function BantuanPage() {
  return (
    <PageContainer>
      <main>
        <h1 className="text-2xl font-serif text-slate-900">Bantuan</h1>

        <section id="cara-kerja" className="mt-10 scroll-mt-24">
          <h2 className="text-xl font-serif text-slate-900">Cara Kerja</h2>
          <p className="mt-2 text-sm text-slate-500">
            Langkah sederhana untuk menemukan dan melaporkan peluang.
          </p>
          <ol className="mt-6 space-y-4">
            <li className="flex gap-3">
              <span className="flex-shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">1</span>
              <div>
                <p className="font-medium text-slate-800">Cari peluang</p>
                <p className="mt-1 text-sm text-slate-500">
                  Gunakan kolom pencarian dan filter untuk menemukan magang, MBKM, part-time, beasiswa, lomba, atau kegiatan kampus.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex-shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">2</span>
              <div>
                <p className="font-medium text-slate-800">Cocokkan profil</p>
                <p className="mt-1 text-sm text-slate-500">
                  Isi informasi pribadi agar rekomendasi peluang yang sesuai dengan kualifikasimu.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex-shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">3</span>
              <div>
                <p className="font-medium text-slate-800">Cek dan laporkan peluang mencurigakan</p>
                <p className="mt-1 text-sm text-slate-500">
                  Jika ditemukan iklan atau lowongan mencurigakan, laporkan melalui halaman Lapor dengan mencantumkan nama peluang atau tautan.
                </p>
              </div>
            </li>
          </ol>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-serif text-slate-900">Pertanyaan Umum</h2>
          <p className="mt-2 text-sm text-slate-500">
            Jawaban bersifat contoh dan informasi masih dalam tahap pengembangan.
          </p>
          <details className="mt-4 group">
            <summary className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              Apakah harga di HargaPage merupakan harga asli?
            </summary>
            <p className="mt-2 text-sm text-slate-500">
              Tidak. Harga adalah asumsi awal untuk demo kampus. Pembayaran paket Lanjutan memakai QRIS dan dikonfirmasi manual oleh admin, sehingga status "Menunggu verifikasi" bisa butuh waktu.
            </p>
          </details>
          <details className="mt-4 group">
            <summary className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              Apakah penjelasan AI di Cocokkan Aku memberikan jaminan hasil kerja?
            </summary>
            <p className="mt-2 text-sm text-slate-500">
              Tidak. Penjelasan AI adalah fitur demo yang masih dalam pengembangan. Hasil AI tidak dijamin sebagai kualifikasi kerja atau outcome nyata.
            </p>
          </details>
          <details className="mt-4 group">
            <summary className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              Apakah saya harus membayar untuk menggunakan fitur Gratis?
            </summary>
            <p className="mt-2 text-sm text-slate-500">
              Tidak. Paket Gratis (Rp 0) dapat digunakan tanpa biaya. Fitur lengkapnyaseperti pencarian, filter, detail peluang, Cocokkan Aku, dan Lapor peluang mencurigakan.
            </p>
          </details>
          <details className="mt-4 group">
            <summary className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              Bagaimana cara mengakses paket Perusahaan Basic dan Perusahaan Boost?
            </summary>
            <p className="mt-2 text-sm text-slate-500">
              Harga paket Perusahaan ditulis sebagai "Hubungi kami" karena langkah selanjutnya memerlukan koordinasi langsung. Silakan hubungi tim melalui halaman Hubungi.
            </p>
          </details>
          <details className="mt-4 group">
            <summary className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              Apakah data yang saya temukan di Cari Peluang akurat?
            </summary>
            <p className="mt-2 text-sm text-slate-500">
              Saat ini data masih contoh untuk demo. Data aktual akan dimuat dari backend nanti. Gunakan fitur Lapor jika menemukan informasi yang mencurigakan.
            </p>
          </details>
        </section>

        <div className="mt-10 text-center">
          <Link to="/hubungi" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 font-semibold text-white transition hover:bg-amber-400">
            Hubungi tim
          </Link>
        </div>
      </main>
    </PageContainer>
  );
}
