# 00 — Aturan umum proyek Savemoney

Dokumen ini berlaku untuk semua fase. Dibaca dulu sebelum mengerjakan fase apa pun.

## Kompatibilitas hosting (rencana Cloudflare Workers + D1)

- Hindari `$transaction` multi-langkah. Rancang operasi yang idempoten atau satu
  operasi batch, supaya aman bila dijalankan ulang dan tetap jalan di D1 yang
  tidak mendukung transaksi interaktif.
- Jangan simpan state di memori server (rate limit, sesi, cache) sebagai satu-satunya
  sumber kebenaran. State yang penting harus ada di database.
- Jangan pakai library native Node (sharp, bcrypt native, better-sqlite3, fs, path
  untuk data pengguna). WebCrypto boleh.
- Jangan simpan file di disk lokal. Semua unggahan lewat satu fungsi penyimpanan
  (`src/lib/storage.ts`) yang bisa diganti backend-nya (R2, S3, lokal untuk dev).
- Semua tabel baru lewat migrasi Prisma yang rapi, dengan nama file deskriptif.

## AI dan perhitungan

- Angka dihitung di kode. AI hanya menulis teks atau mengusulkan struktur yang
  divalidasi ulang; nominal tidak boleh berasal dari model.
- Setiap fitur AI wajib punya fallback tanpa key (API key belum diisi) dan tetap
  berguna.
- Pakai pola yang sudah ada: `lib/ai/client.ts` (`generateJson`), `lib/ai/usage.ts`
  (`UsageCounter`, kuota harian), dan `lib/rate-limit.ts` di server action/route.
- Jangan panggil API sungguhan di test.

## Validasi dan UX

- Validasi Zod di server untuk setiap input; jangan percaya data dari klien.
- Cek kepemilikan data per pengguna (`userId` di setiap query/aksi tulis).
- Setiap halaman punya state loading, kosong, dan error yang jelas.
- Tap target minimal 44px, mobile-first, teks bahasa Indonesia santai tapi sopan.
- Format uang: `Rp 1.250.000` lewat `formatRupiah`.

## Test dan efisiensi

- Unit test untuk logika perhitungan (fungsi murni), bukan untuk JSX.
- Jalankan test hanya untuk modul yang diubah, lalu `tsc --noEmit` dan `eslint`
  di akhir. Jangan `next build` penuh kecuali diminta.
- Jangan baca ulang file yang tidak terkait tugas yang sedang dikerjakan.
