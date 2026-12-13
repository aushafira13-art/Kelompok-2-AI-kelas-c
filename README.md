# STOEFL

STOEFL adalah alat latihan TOEFL, bukan penyelenggara tes resmi, tanpa sertifikat, dan skor yang ditampilkan hanya estimasi.

## Live

https://stoefl.hanin-shinta123.workers.dev

## Fitur

- Placement adaptif untuk menilai kelemahan awal.
- Latihan harian dengan pengulangan soal yang pernah salah.
- Listening dengan suara browser dan mode latihan/tes.
- Hasil latihan serta peta kelemahan per topik.
- Dashboard progres dan aktivitas harian.
- Penjelasan AI bertingkat (normal dan lebih sederhana).
- Coach AI untuk bertanya dan membuat rencana belajar.
- Login dan riwayat latihan tersimpan di database.
- Paket Gratis, Pro, dan Sprint dengan pembatasan harian.
- Harga serta halaman legal (Syarat, Privasi, dan Kontak).

## Bank soal

Bank soal 140 soal: Structure 49, Listening 43, dan Reading 48.

## Teknologi

- Next.js Pages Router
- Tailwind CSS
- Prisma 7 dengan Postgres Neon
- Google Gemini
- Cloudflare Workers via OpenNext

## Menjalankan lokal

1. `npm install`
2. Buat file `.env` dengan variabel berikut (tanpa nilai):
   ```env
   DATABASE_URL=
   JWT_SECRET=
   GEMINI_API_KEY=
   GEMINI_MODEL=
   ```
3. `npm run dev`
4. `npm test`

## Deploy

- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- Secrets dipasang lewat `wrangler secret put`.

## Struktur folder

- `pages/` — halaman dan API routes.
- `src/lib/` — logika soal, plan, autentikasi, Prisma, dan AI.
- `src/components/` — komponen UI.
- `prisma/` — skema dan migrasi database.
- `public/` — aset statis.

## Keterbatasan

- Pembayaran masih simulasi mode demo.
- Bank soal masih kecil.
- Nilai kesulitan soal belum dikalibrasi.
- Listening memakai suara browser dan belum masuk estimasi skor.
- Pembatasan Listening hanya di tampilan.
- Batas gratis Gemini dipakai bersama semua pengguna.

