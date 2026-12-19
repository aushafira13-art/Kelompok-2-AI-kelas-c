# PeluangKu

PeluangKu adalah platform karier dan kegiatan kampus untuk mahasiswa FEB Undip. Pengguna dapat mencari peluang, mencocokkannya dengan profil, dan melihat paket layanan. Pembayaran dalam mode demo.

## Live

https://peluangku-app.aclude003.workers.dev

## Fitur

- Cari Peluang (magang, MBKM, part-time, beasiswa, lomba, kegiatan kampus) dengan filter dan halaman detail.
- Cocokkan Aku: pencocokan peluang dengan profil pengguna beserta penjelasan otomatis.
- Halaman Harga dan Checkout dengan pembayaran QRIS bernominal otomatis.
- Halaman status pembayaran.
- Login dan registrasi.
- Halaman Lapor, Hubungi, dan Bantuan.
- Data contoh untuk demo: 24 peluang, 6 perusahaan, 10 artikel.

## Catatan pembayaran QRIS (mode demo)

- QRIS statis toko diubah menjadi QRIS bernominal di sisi server sesuai harga paket.
- Konfirmasi pembayaran dilakukan manual. Setelah pembeli menekan "Saya sudah bayar", status menjadi "Menunggu verifikasi".
- Data QRIS disimpan sebagai secret di Cloudflare (`QRIS_STATIC`), bukan di repo.

## Teknologi

- Frontend: Vite, React, TypeScript, Tailwind CSS.
- Backend: Cloudflare Workers dengan Hono.
- Database: Cloudflare D1 (SQLite).
- Hosting: Cloudflare Workers.

## Menjalankan lokal

1. `npm install`
2. `npm run build`
3. `npm run migrate`
4. `npm run seed`
5. `npm run dev`
6. `npm test`

Buka `http://localhost:8787/api/health` untuk memastikan server berjalan. Untuk pembayaran QRIS, siapkan secret `QRIS_STATIC` (tidak disertakan di repo).

## Deploy

Deploy otomatis lewat integrasi GitHub di Cloudflare Workers. Setiap push ke branch `main` memicu build dan deploy. Secret dipasang lewat dashboard Cloudflare (Settings, Variables and secrets) atau `wrangler secret put`.

## Catatan keamanan login

Login memakai PBKDF2-HMAC-SHA256 dengan 20.000 iterasi. Angka ini kompromi karena batas CPU 10 ms pada paket Workers Free, dan sesuai untuk demo kuliah. Untuk produksi, naikkan iterasi atau gunakan login OAuth. Nilainya diatur di `src/config/auth.ts`.

## Struktur folder

- `src/` : backend (route, service, migrasi, seed).
- `frontend/` : aplikasi React.
- `test/` : pengujian.
- `wrangler.toml` : konfigurasi Cloudflare Workers.
