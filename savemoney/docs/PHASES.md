# Peta Fase Savemoney

Dokumen ini mencatat pembagian fase pengembangan yang dipakai di repo ini.
Status diperbarui setiap kali sebuah fase selesai dan di-merge.

Legenda status: **selesai** · **sebagian** · **belum**

## Fase 1 — Fondasi & akun

Cakupan: setup Next.js + Prisma/SQLite, skema data awal, seed demo, autentikasi
(kini PBKDF2-HMAC-SHA256 dengan rehash hash bcrypt lama + sesi JWT httpOnly), proteksi route, onboarding uang saku,
dashboard ringkasan bulanan, pengaturan dasar (profil, tema, status AI),
komponen UI dasar, halaman privasi.

Status: **selesai**

## Fase 2 — Pencatatan pengeluaran

Cakupan: daftar transaksi (filter kategori/tipe/rentang tanggal, pencarian,
pagination), form cepat 3 ketukan dengan parser nominal + pratinjau yang bisa
diedit, input suara Web Speech API (id-ID) dengan fallback, server action
create/update/delete dengan validasi Zod dan cek kepemilikan, ubah uang saku &
tanggal masuk, kelola kategori (tambah/ubah/sembunyikan), tombol cepat dan
ringkasan "pengeluaran kecil" (< Rp25.000), unit test parser dan filter.
AI belum dipanggil; kategori memakai aturan kata kunci sederhana.

Status: **selesai** di branch `fase-2-pencatatan` (commit "Fase 2: pencatatan
pengeluaran"). Sisa yang belum ada: infinite scroll (dipakai pagination), OCR
struk, dan pengingat harian — semuanya masuk Fase 3/7.

## Fase 3 — AI, prediksi & peringatan dini

Cakupan: kategorisasi otomatis berbasis AI, OCR struk, penyempurnaan parser
kalimat, insight bulanan, serta **prediksi uang saku habis tanggal berapa +
peringatan dini**. Proyeksi dihitung dari laju pengeluaran harian dan sisa hari
(statistik lokal, tetap jalan tanpa API key); AI hanya dipakai untuk menjelaskan
prediksi dan menyusun saran hemat. Peringatan muncul di dashboard saat proyeksi
habis sebelum akhir bulan, plus opsi pengingat harian.

Status: **sebagian** — dua bagian sudah dikerjakan.

### Fase 3a — AI pencatatan (selesai, merged ke `main`)

Kategorisasi teks/suara, aturan merchant, OCR struk, dan penghitung pemakaian
sudah jalan di branch `fase-3-ai` (fallback kata kunci aktif tanpa API key).

Yang sudah ada:

- `POST /api/ai/interpret` — kalimat/transkrip → `{amount, categoryId, merchant, note, date, confidence}`.
  Nominal selalu diparsing kode; AI hanya memilih kategori & merchant. MerchantRule
  pengguna dipakai sebelum AI, fallback aturan kata kunci bila AI gagal/timeout/key kosong.
- `POST /api/ai/receipt` — foto struk (JPEG/PNG/WebP, ≤1,5 MB base64) → toko, tanggal, total, item.
  Gambar tidak disimpan; klien mengompres sebelum kirim.
- Koreksi kategori saat menyimpan transaksi otomatis menjadi `MerchantRule`.
- Rate limit per pengguna, kuota harian (`UsageCounter`), `max_tokens`, timeout 12 dtk.
- `docs/AI-SMOKE-TEST.md` — daftar uji setelah key diisi.

### Fase 3b — Prediksi uang saku & peringatan dini (branch `fase-3b-prediksi`)

Cakupan: proyeksi tanggal uang saku habis + rentang kepercayaan, batas aman
harian, peringatan bertingkat (kuning/merah) dengan saran konkret, grafik
proyeksi saldo, anggaran per kategori opsional, dan narasi AI sebagai lapisan
teks saja.

Prinsip: **semua angka dihitung kode** (`src/lib/forecast`, fungsi murni tanpa
Prisma dan tanpa AI). AI hanya menulis ringkasan/saran dari data ringkas yang
sudah dihitung; bila key kosong/gagal/kuota habis, dipakai templat berbasis aturan.

Yang sudah ada:

- `src/lib/forecast/forecast.ts` — `computeForecast`, `computeSpendStats`,
  `computeBurnPerDay`, `buildBalanceSeries`. Rata-rata harian berbobot data
  terbaru (`RECENCY_DECAY = 0.85`), ditambah tren linear yang dibatasi ±30%
  rata-rata, ditambah tagihan rutin terjadwal pada tanggalnya.
- `src/lib/forecast/scheduled.ts` — `detectScheduledExpenses`: tagihan bulanan
  (kos, pulsa, langganan) dideteksi dari ≥2 bulan riwayat, toleransi nominal 25%
  dan tanggal ±3 hari, memakai median.
- `src/lib/forecast/messages.ts` — `forecastCopy`, `requiredDailyCut`,
  `budgetStatus` (dekat batas ≥80%), `topOverBudget`. Saran dibulatkan ke atas
  kelipatan Rp500 dan tidak menghakimi.
- `src/lib/queries/forecast.ts` — `getDashboardForecast` (riwayat 90 hari,
  jendela rata-rata 35 hari) dan `getBudgetSettings` untuk form anggaran.
- `src/lib/ai/forecast-note.ts` — narasi AI `{summary, suggestion}` dengan
  fallback templat, rate limit 6×/menit, kuota harian 40, cache 10 menit.
- Dashboard: kartu prediksi (`forecast-card.tsx`), grafik saldo Recharts
  (`balance-chart.tsx`), daftar anggaran dengan progress bar
  (`budget-progress.tsx`).
- Pengaturan: form anggaran per kategori (`budget-form.tsx`, `saveBudgetsAction`).
- Kasus tepi yang ditangani: data <3 hari, belum ada pengeluaran, uang saku
  belum diisi, pemasukan tambahan.
- Ambang peringatan: **kuning** bila proyeksi habis ≤5 hari sebelum akhir bulan;
  **merah** bila >5 hari sebelum akhir bulan atau ada anggaran kategori terlampaui.
- Seed demo 3 kondisi: `npm run db:seed -- --scenario=aman|kuning|merah`.
- Unit test: `src/lib/forecast/*.test.ts`.

Belum dikerjakan: insight bulanan dan pengingat harian (Fase 7).

## Fase 4 — Split bill

Cakupan: buat tagihan bersama, bagi rata atau per item, tandai siapa yang sudah
bayar, ringkasan utang antar teman, dan tautan bagi hasil.

Status: **selesai** di branch `fase-4-splitbill` (belum merged).

Yang ada:

- Kontak: tambah/ubah/hapus nama, nomor WhatsApp, catatan. Nama unik per pengguna.
- Split bill mode **rata** (subtotal + pajak % + service %) dan mode **per item**
  (tiap item dibagi ke peserta terpilih). Pajak dan service dialokasikan
  proporsional terhadap porsi dasar tiap peserta.
- Pembulatan largest-remainder: setiap peserta dapat angka bulat rupiah dan
  jumlah semua bagian **tepat** sama dengan total, selisih maksimal Rp 1 antar
  peserta, deterministik (sisa ke peserta paling awal). Logika murni di
  `src/lib/splitbill/calc.ts`, diuji 28 kasus.
- Status bayar dihitung dari nominal (`paymentStatus`), bukan kolom tersimpan:
  belum, sebagian, lunas. Pelunasan dicatat bertahap lewat `DebtPayment`.
- Teks tagihan siap kirim: salin ke clipboard, Web Share API (fallback salin),
  `wa.me`, dan `t.me/share/url`. Info rekening/e-wallet dari Pengaturan ikut
  tercantum bila diisi.
- Pengingat tiga nada (halus H+3, tegas H+7, terakhir setelahnya). Dihitung saat
  halaman dibuka dari tanggal tagihan (hari kalender WIB), tanpa cron.
- Halaman Utang-Piutang: piutang, utang, posisi bersih, catat utang manual,
  cicilan, dan riwayat pembayaran. Tagihan split bill otomatis jadi satu baris
  utang per peserta non-host.
- Seed demo: 4 kontak, 3 tagihan (rata + pajak/service, per item, tagihan lama
  9 hari untuk memicu H+7), 2 utang manual, info pembayaran contoh.
- Tanpa AI: semua angka dihitung di kode, tidak ada kuota yang terpakai.

## Fase 5 — Usaha kecil

Cakupan: pencatatan pemasukan usaha, HPP per produk, stok sederhana, laba kotor,
dan pemisahan laporan pribadi vs usaha.

### Fase 5a — Modul usaha untuk pedagang (branch `fase-5a-usaha`)

Status: **selesai** (menunggu review)

- Dua mode pengguna di tabel `User`: `mahasiswa` dan `pedagang`. Onboarding
  menanyakan mode lebih dulu; pedagang cukup isi nama usaha dan jenis usaha,
  tidak ditanya uang saku. Mode bisa diganti kapan saja di Pengaturan.
- Empat template jenis usaha (`warung`, `laundry`, `makanan`, `lainnya`) hanya
  berisi data: istilah item, satuan, fitur yang tampil, dan kategori biaya.
  Tabel dan kode inti sama untuk semua jenis.
- Kasir: pilih produk, ubah jumlah, diskon Rp/%, metode bayar (tunai, QRIS,
  transfer, kasbon), uang cepat, kembalian. Stok 0 tidak memblokir penjualan.
- Produk & stok: harga jual dan HPP, lacak stok opsional per barang. Stok adalah
  buku mutasi `StockMovement` (`sale`, `cancel`, `restock`, `adjust`, `waste`);
  saldo dihitung dari jumlah `delta`, bukan kolom state.
- Pelanggan & kasbon: saldo per pelanggan dihitung dari nota, pengingat tagihan
  lewat `wa.me`. Laundry punya alur pesanan `received → processing → ready →
  picked` yang hanya maju satu langkah; koreksi lewat pembatalan berjejak.
- Nota: nomor per jenis + tanggal WIB + urutan harian (`WRG-20261204-001`),
  teks nota siap salin/kirim, cetak lewat CSS `@media print`.
- Laporan: omzet, HPP, laba kotor, biaya, laba bersih, transaksi, piutang, dan
  tunai masuk untuk periode hari/pekan/bulan; produk dan pelanggan teratas.
- Tutup kasir: uang tunai seharusnya vs uang dihitung, selisih disimpan per hari
  (unik per pengguna + tanggal).
- Navigasi per mode: pedagang dapat beranda `/usaha` dan lima menu bawah
  (Kasir, Produk, Pelanggan, Laporan, Lainnya). Split bill dan prediksi uang
  saku disembunyikan, tapi bisa dinyalakan lagi lewat `showPersonalTools` di
  Pengaturan.
- Seed demo: `npm run db:seed -- --usaha=warung|laundry|makanan|lainnya`
  membuat 12 hari transaksi, produk, pelanggan, mutasi stok, pengeluaran, dan
  satu tutup kasir. Tanpa AI, semua angka dihitung di kode.

### Fase 5b — Kalkulator HPP (branch `fase-5b-hpp`)

Status: **selesai, menunggu migrasi** (`HppRecipe` + `HppIngredient` sudah ada di
schema; jalankan `npm run db:migrate -- --name fase5b_hpp` saat server dev mati,
lalu `npx prisma generate`).

- Resep per produk: bahan dengan harga beli satu kemasan, isi kemasan, jumlah
  terpakai per batch, dan satuan. Satuan beli boleh beda dari satuan pakai
  (beli kg, pakai gram) karena ada konversi gram/kg dan ml/liter.
- Biaya batch lain: kemasan, tenaga kerja, dan biaya lain (gas/listrik/
  penyusutan). HPP per unit = total biaya batch ÷ jumlah unit jadi.
- Tombol "Pakai sebagai HPP produk" menyalin HPP hasil hitung ke
  `BusinessProduct.cost`. Penjualan yang sudah tercatat tidak berubah karena
  HPP-nya sudah snapshot di `BusinessSaleItem.cost` / `BusinessSale.costTotal`.
- Skenario harga jual margin 20/30/50%, margin aktual pada harga sekarang,
  BEP dalam unit, dan laba satu batch penuh.
- Laundry: contoh resep siap pakai berisi deterjen, listrik, dan air per kg,
  ditambah biaya tenaga kerja per batch.
- Logika murni di `src/lib/hpp` (`calc.ts`, `preset.ts`) dengan 18 tes vitest,
  termasuk jumlah produksi 0, satuan tidak sepadan, dan pembulatan rupiah.
- Halaman `/usaha/hpp` (daftar produk + status resep) dan
  `/usaha/hpp/[productId]` (kalkulator). Menu HPP ada di Lainnya, dan tiap
  produk di halaman Produk punya tombol kalkulator.
- Tanpa `$transaction`: bahan baru ditulis lebih dulu, bahan lama baru dihapus,
  jadi resep lama tetap utuh bila penyimpanan gagal.

### Fase 5b-B — Pre-order makanan & lainnya (branch `fase-5b-hpp`)

Status: **selesai** (`BusinessOrder` + `BusinessOrderItem` sudah dimigrasikan).

- Pesanan disimpan terpisah di `BusinessOrder`, bukan langsung jadi penjualan:
  pelanggan (tetap atau manual), item, tanggal ambil/kirim, DP, catatan, dan
  status `baru → diproses → siap → selesai` (batal dari status mana pun yang
  belum final). Maju satu langkah, tidak boleh lompat.
- Harga jual dan HPP item disalin dari produk saat pesanan dibuat
  (`BusinessOrderItem.price`/`cost`), jadi perubahan harga belakangan tidak
  mengubah pesanan lama.
- Saat status `selesai`, penjualan dibuat lewat jalur yang sama dengan kasir
  (`writeSale` di `src/lib/business/sale-writer.ts`, dipakai juga oleh
  `createSaleAction`). Kunci idempoten `clientKey = order:<id>` plus
  `BusinessOrder.saleId @unique` membuat aksi aman diulang: tidak ada nota ganda,
  klik kedua hanya mengembalikan nota yang sudah ada.
- DP ikut sebagai `paidAmount` + satu `BusinessSalePayment`, sehingga status nota
  jadi `partial` (atau `paid` bila DP menutup total). Sisa tagihan tampil di
  daftar dan detail pesanan.
- Daftar pesanan per tanggal ambil/kirim (`?tanggal=YYYY-MM-DD`, navigasi
  hari sebelumnya/berikutnya), dikelompokkan per status, dengan tombol kabari
  pelanggan lewat `wa.me` berisi status, tanggal, total, DP, dan sisa.
- Halaman `/usaha/pesanan/baru` untuk membuat pesanan dan
  `/usaha/pesanan/[orderId]` untuk detail + aksi status. Fitur baru
  `features.preorder` di template menyalakan menu Pesanan untuk makanan/lainnya;
  laundry tetap memakai alur order lamanya.
- Logika murni di `src/lib/business/orders.ts` dengan 13 tes vitest: alur status
  (maju, lompat ditolak, final), kunci idempoten, nominal DP/sisa, nomor
  `PSN-YYYYMMDD-NNN`, dan teks WA. Tanpa `$transaction`.

### Fase 5b-C — Anggaran acara, mode mahasiswa

Status: **selesai, menunggu migrasi** (`EventBudget` + `EventBudgetItem` sudah ada
di schema; jalankan `npm run db:migrate -- --name fase6_anggaran_acara`, lalu
`npx prisma generate`).

- Model `EventBudget` (nama acara, jenis, jumlah peserta, `reservePercent`) dan
  `EventBudgetItem` (nama komponen, `kind` `per_person`|`fixed`, nominal,
  `sortOrder`). Semua query dan aksi memakai `userId`.
- Logika murni di `src/lib/eventbudget/calc.ts`: subtotal (per orang × peserta +
  biaya tetap), dana cadangan default 10% (bisa 0%), total, biaya per peserta,
  harga tiket minimum impas (dibulatkan ke atas per Rp500), simulasi 50/75/100
  peserta, dan penyusun CSV. Nominal selalu dibulatkan ke rupiah bulat.
- Template siap pakai (`src/lib/eventbudget/templates.ts`): seminar kampus, buka
  bersama, lomba/kepanitiaan, rapat. Memilih template hanya mengisi form; semua
  baris tetap bisa diedit, ditambah, atau dihapus.
- Halaman `/anggaran-acara`: daftar anggaran tersimpan (total, per peserta,
  tiket minimum), editor dengan ringkasan langsung, tabel + grafik Recharts
  simulasi peserta, ekspor CSV lewat `/anggaran-acara/[id]/csv`, dan hapus
  dengan konfirmasi. Menu sidebar hanya muncul untuk `mode === "mahasiswa"`,
  halaman dan aksi menolak mode lain.
- Simpan tanpa `$transaction`: saat mengedit, komponen baru ditulis dulu, baru
  komponen lama yang tidak terpakai dihapus; anggaran baru dibuat dengan nested
  create. Tap target ≥ 44px, mobile-first.
- 13 tes vitest di `src/lib/eventbudget/calc.test.ts`: peserta 0, komponen
  kosong, cadangan 0%, pembulatan rupiah dan tiket, simulasi, serta escape CSV.

## Fase 6 — Anggaran, utang-piutang & pembelajaran

Cakupan: utang-piutang, anggaran acara, modul belajar investasi, cek bodong,
dan chatbot keuangan. (Anggaran per kategori sudah dikerjakan di Fase 3b.)

Status: **sebagian** — anggaran acara (C) selesai dan seed demo (E) sudah
menambahkan dua anggaran contoh untuk akun mahasiswa; saran AI (D) dilewati.
Modul belajar investasi, cek bodong, dan chatbot belum.

## Fase 7 — Privasi data & peluncuran

Cakupan: ekspor data (CSV/JSON), hapus akun beserta seluruh datanya, audit
keamanan, uji aksesibilitas, dokumentasi operasional, dan deploy produksi.

Status: **sebagian** (branch `fase-rapikan`) — ekspor data JSON
(`src/lib/account/export.ts`, `GET /api/akun/ekspor`) dan hapus akun
(`src/lib/account/delete.ts`, aksi `deleteAccountAction` dengan verifikasi kata
sandi, konfirmasi `HAPUS`, rate limit 5/15 menit, `deleteMany` berurutan tanpa
`$transaction`, aman diulang) sudah jalan di Workers/D1. Audit keamanan,
aksesibilitas, dokumentasi operasional, dan deploy produksi belum.

## Fase 8 — Langganan berbayar (QRIS dinamis + persetujuan admin)

Status: **selesai** (branch `fase-langganan`).

- Fondasi: parser TLV/CRC16 QRIS (`src/lib/payments/qris.ts`), ubah statis → dinamis
  dengan nominal + kode unik 101-999, kedaluwarsa 30 menit, maks 5 PENDING per
  pengguna, `approvePayment` idempoten tanpa `$transaction`, provider
  `manual-qris` + registry, migrasi `0002_langganan.sql` (tabel `Plan`,
  `Subscription`, `Payment` + 2 paket bawaan).
- Skrip: `qris-import.mjs` (decode PNG/JPG di luar repo, hanya cetak panjang teks
  dan 6 karakter pertama), `admin-emails.mjs`, `dev-vars.mjs`.
- UI: `/langganan` (paket dari tabel `Plan`, status, tombol berlangganan),
  `/langganan/bayar/[id]` (QR SVG `qrcode-generator@2.0.4`, nominal + "termasuk
  kode unik Rp…", hitung mundur, buat ulang saat kedaluwarsa, catatan opsional,
  status dari server, pesan ramah bila `QRIS_STATIC` kosong), `/admin/pembayaran`
  (khusus `ADMIN_EMAILS`, cek server di halaman & aksi, non-admin 404, daftar
  PENDING + riwayat).
- Pembatasan fitur lewat satu helper `isPro(user)` di
  `src/lib/subscription/access.ts`: Gratis = mahasiswa dasar + usaha dasar dengan
  maks 20 produk aktif; Pro = anggaran acara, ekspor CSV, produk tanpa batas,
  laporan mingguan/bulanan, HPP, pre-order, tutup kasir. Fitur terkunci
  mengarahkan ke `/langganan?fitur=<kunci>`; data lama tetap tampil, hanya
  pembuatan/pengubahan baru yang diblokir. Lencana Gratis/Pro di `AppShell` dan
  `/pengaturan`.
- Tes: `limits.test.ts`, `access.test.ts`, `admin.test.ts`, `subscriptions.test.ts`
  (isPro, batas 20 produk, otorisasi admin, setujui idempoten, penolakan
  non-admin, buat ulang, catatan) dengan SQLite sementara `src/test/payment-db.ts`.

## Fase 9 — Area admin terpisah

Status: **selesai** (branch `fase-admin`).

- Route group `src/app/admin` dengan layout `AdminShell` sendiri (sidebar admin),
  `robots: noindex/nofollow`, `src/app/robots.ts` melarang `/admin`, tanpa sitemap.
  Pemeriksaan server di layout, tiap halaman (`requireAdminPage`), dan tiap aksi
  (`requireAdminAction`); non-admin 404.
- `/admin` ringkasan (pengguna, pengguna baru 7 hari, Pro aktif, PENDING,
  pendapatan PAID bulan ini + total dari `Plan.priceRupiah`), `/admin/pembayaran`
  dipindah tanpa ubah logika, `/admin/pengguna` (cari email/nama, paging 20,
  status Gratis/Pro, beri/cabut Pro dengan catatan wajib, idempoten lewat
  `AdminAction.requestKey`, memakai `computeGrantPeriod`).
- Migrasi `0003_admin.sql` (tabel `AdminAction`); `ADMIN_USER_SELECT` hanya kolom
  identitas sehingga admin tidak membaca data keuangan pengguna. Tautan "Panel
  Admin" di `AppShell` hanya untuk admin.
- Tes: `summary.test.ts`, `users.test.ts`, `admin-area.test.ts`,
  `actions/admin.test.ts` (otorisasi + 404 non-admin, pencarian, paging, beri/cabut
  Pro idempoten, log tercatat, larangan baca data keuangan).
- Bagian 2: `/admin/paket` (edit harga/durasi/urutan/aktif, validasi harga positif &
  durasi ≥ 1, hapus hanya paket belum terpakai, nonaktifkan sebagai gantinya),
  `/admin/log` (riwayat `AdminAction` dengan paging 20), menu "Paket" dan "Log" di
  sidebar admin. Migrasi `0004_paket.sql`: `Payment.planPriceRupiah` +
  `Payment.planDurationDays` (snapshot saat tagihan dibuat, di-backfill dari paket)
  dan `AdminAction.targetLabel`. Perubahan paket hanya berlaku untuk tagihan baru;
  `approvePayment` memakai snapshot durasi, pendapatan `/admin` memakai snapshot
  harga. `/langganan` hanya menampilkan paket aktif (`listActivePlans`). Tes:
  - Tes: `lib/admin/plans.test.ts`, `actions/plans.test.ts`.
  - Bagian 3 (branch `fase-rapikan`): `/admin/ai` untuk kartu status layanan AI
    dan pemakaian AI hari ini (`getUsageTodayAll`, agregat per fitur), menu "AI" di
    sidebar admin; `/pengaturan` tidak lagi memuat kartu AI. Teks keamanan/privasi
    disesuaikan dengan kode (PBKDF2 + rehash hash lama, cookie httpOnly SameSite
    Lax 30 hari secure di produksi, admin hanya melihat data akun & langganan).
    Fitur yang tidak ada (chatbot, cek tawaran investasi, izin AI) dihapus dari
    teks UI/privasi/landing. Tes: `lib/account/{account,copy}.test.ts`,
    `lib/actions/account.test.ts`.

## Catatan urutan

- Fase 2 sengaja tidak memakai AI agar pencatatan bisa dipakai offline/murah;
  AI masuk di Fase 3 sebagai lapisan bantu, bukan ketergantungan.
- Prediksi uang saku habis ditempatkan di Fase 3 karena butuh data pengeluaran
  yang rapi dari Fase 2, dan paling berguna bila digabung dengan peringatan dini.
