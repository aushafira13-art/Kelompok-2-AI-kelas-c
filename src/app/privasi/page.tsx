import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "Privasi & Disclaimer",
  description:
    "Bagaimana Savemoney menyimpan data keuanganmu, kapan data dikirim ke layanan AI, dan batas tanggung jawab aplikasi.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Kembali
      </Link>

      <div className="mt-4">
        <Wordmark />
      </div>

      <h1 className="mt-6 flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
        <ShieldCheck className="h-6 w-6 text-brand-strong dark:text-brand" aria-hidden="true" />
        Privasi & Disclaimer
      </h1>
      <p className="mt-2 text-sm text-muted">Terakhir diperbarui: 30 November 2026</p>

      <div className="mt-6 space-y-6 text-sm leading-relaxed text-muted">
        <section>
          <h2 className="text-base font-semibold text-ink">1. Data yang kami simpan</h2>
          <p className="mt-1">
            Nama panggilan, email, password (hash bcrypt), uang saku bulanan, serta catatan
            transaksi, anggaran, split bill, dan data usaha yang kamu masukkan sendiri. Data
            disimpan di database aplikasi Savemoney, bukan dijual atau dibagikan untuk iklan.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink">2. Kapan data dikirim ke layanan AI</h2>
          <p className="mt-1">
            Hanya saat kamu memakai fitur AI: kategorisasi otomatis, pembacaan struk, chatbot, atau
            pemeriksaan tawaran investasi. Teks atau gambar dikirim ke penyedia AI (Sumopod) untuk
            diproses pada permintaan itu, dengan data seminimal mungkin — kami tidak mengirim nomor
            rekening, NIK, atau nomor telepon.
          </p>
          <p className="mt-2">
            Tanpa persetujuanmu, chatbot tidak akan memakai ringkasan data keuanganmu. Semua fitur
            inti tetap berjalan tanpa AI.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink">3. Keamanan</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Password tidak pernah disimpan dalam bentuk terbaca.</li>
            <li>Sesi memakai cookie httpOnly bertanda tangan (JWT HS256).</li>
            <li>Kunci API hanya berada di server melalui variabel environment.</li>
            <li>Setiap input divalidasi ulang di server, dengan rate limit pada login dan AI.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink">4. Hak kamu</h2>
          <p className="mt-1">
            Kamu bisa meminta ekspor dan penghapusan seluruh data. Fitur ekspor/hapus akun tersedia
            di dalam aplikasi pada tahap akhir pengembangan; sebelum itu, hubungi pengelola instance
            Savemoney yang kamu pakai.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink">5. Disclaimer</h2>
          <p className="mt-1">
            Savemoney adalah alat bantu pencatatan dan edukasi, bukan penasihat keuangan, bukan
            lembaga jasa keuangan berizin, dan tidak menjamin hasil investasi apa pun. Perhitungan
            prediksi bersifat estimasi dari data yang kamu masukkan.
          </p>
          <p className="mt-2">
            Aplikasi tidak pernah menyatakan sebuah platform “pasti legal” atau “pasti ilegal”.
            Selalu verifikasi sendiri melalui Kontak OJK 157, WhatsApp 081157157157, situs
            ojk.go.id, daftar entitas berizin OJK, dan Satgas Pasti. Kontak serta tautan resmi harus
            diperiksa ulang sebelum rilis produksi.
          </p>
        </section>
      </div>
    </div>
  );
}
