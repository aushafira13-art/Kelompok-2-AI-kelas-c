# Savemoney

Aplikasi manajemen keuangan untuk mahasiswa Indonesia. Fokusnya satu hal yang
paling sering bikin uang saku habis sebelum akhir bulan: pengeluaran kecil yang
lupa dicatat. Savemoney membuat pencatatan selesai dalam 3 ketukan, lalu
menunjukkan sisa uang, batas aman harian, dan prediksi tanggal uang habis
beserta peringatan dini.

## Fitur saat ini

- Autentikasi email/password (hash PBKDF2-HMAC-SHA256 100.000 iterasi + garam acak;
  hash bcrypt lama otomatis diganti saat login berhasil; sesi JWT HS256 httpOnly,
  SameSite Lax, 30 hari, secure di produksi).
- Onboarding uang saku bulanan dan tanggal masuk.
- Dashboard ringkasan bulan berjalan: sisa uang, batas aman/hari, rata-rata
  pengeluaran, transaksi terakhir, dan pengeluaran kecil.
- **Prediksi uang saku habis** — tanggal proyeksi, rentang kepercayaan, sisa
  hari, dan batas aman harian; dihitung di kode (`src/lib/forecast`), bukan AI.
- **Peringatan bertingkat** kuning/merah dengan saran konkret dan tidak
  menghakimi (contoh: "Kurangi pengeluaran sekitar Rp 10.000/hari agar cukup
  sampai tanggal 30").
- **Grafik proyeksi saldo** sampai akhir bulan (Recharts).
- **Anggaran per kategori** (opsional) dengan progress bar dan peringatan saat
  mendekati/melewati batas.
- Narasi AI singkat untuk prediksi; otomatis jatuh ke templat bila key kosong,
  AI gagal, atau kuota habis.
- Pencatatan cepat: satu kalimat seperti `bakso 15rb`, input suara (Web Speech
  API `id-ID`), kategori manual/aturan kata kunci, tipe pribadi atau usaha.
- Daftar transaksi dengan filter kategori/tipe/rentang tanggal, pencarian,
  pagination, edit, dan hapus.
- Pengaturan uang saku, tanggal masuk, kategori, dan anggaran bulanan.
- Kategorisasi AI dari teks/suara: nominal dari parser kode, kategori & merchant
  dari model, fallback kata kunci bila AI belum aktif.
- Aturan merchant per pengguna: koreksi kategori saat menyimpan langsung diingat.
- Foto struk: dikompres di klien, dibaca model vision sekali, lalu diedit di layar
  konfirmasi sebelum disimpan. Gambar tidak disimpan di server.
- **Split bill** — bagi rata atau per item, pajak & service proporsional,
  pembulatan rupiah yang selalu pas. Status bayar, cicilan, teks tagihan siap
  dibagikan (salin/Web Share/WhatsApp/Telegram), dan pengingat H+3/H+7 tanpa cron.
- **Kontak & utang-piutang** — daftar teman, catatan utang manual, posisi bersih,
  riwayat pembayaran.
- **Mode usaha** — dua mode pengguna (`mahasiswa` / `pedagang`). Pedagang dapat
  kasir, produk & stok, pelanggan & kasbon, nota, laporan laba, dan tutup kasir.
  Empat jenis usaha (`warung`, `laundry`, `makanan`, `lainnya`) hanya mengubah
  istilah, satuan, dan fitur yang tampil; tabel dan kode inti sama.
- **Anggaran acara** (mode mahasiswa) — jenis acara, komponen biaya per orang
  atau tetap, dana cadangan 10%, simulasi 50/75/100 peserta, harga tiket minimum
  agar impas, ekspor CSV.
- **Data kamu** di `/pengaturan`: unduh seluruh data akun sebagai JSON
  (`GET /api/akun/ekspor`) dan hapus akun permanen (perlu kata sandi + ketik
  `HAPUS`, dibatasi 5 percobaan/15 menit, semua `deleteMany` berurutan tanpa
  `$transaction`, aman diulang).
- Mode terang/gelap, halaman privasi.

Fase 3a (kategorisasi AI, aturan merchant, OCR struk), Fase 3b (prediksi &
peringatan dini), Fase 4 (split bill, kontak, utang-piutang), Fase 5a (modul
usaha), Fase 5b (kalkulator HPP, pre-order, anggaran acara), dan seed demo
Fase 6 sudah jalan; uji AI setelah key terisi lewat
[`docs/AI-SMOKE-TEST.md`](docs/AI-SMOKE-TEST.md).

## Tumpukan teknologi

- Next.js 16 (App Router, Server Actions, React 19)
- TypeScript, Tailwind CSS v4
- Prisma 6 + `@prisma/adapter-d1` (Cloudflare D1 di produksi; SQLite lokal hanya
  untuk CLI/migrasi dan tes)
- Zod untuk validasi, jose untuk sesi, WebCrypto PBKDF2 untuk kata sandi
  (bcryptjs hanya memverifikasi hash lama)
- Vitest untuk unit test logika murni

## Instalasi

Prasyarat: Node.js 20+ dan npm.

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
```

Isi variabel di `.env` (lihat tabel di bawah), lalu siapkan database:

```bash
npm run db:migrate        # buat tabel dari prisma/schema.prisma
npm run db:seed           # data demo (opsional)
```

Akun demo dari seed: `demo@savemoney.id` / `demo1234`.

## Variabel environment

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | ya (CLI/tes) | SQLite lokal untuk `prisma` CLI dan tes: `file:./dev.db`. Aplikasi di Workers memakai binding D1 dari `wrangler.jsonc`. |
| `SESSION_SECRET` | ya | Minimal 32 karakter. Buat dengan `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `NEXT_PUBLIC_APP_URL` | tidak | URL aplikasi, default `http://localhost:3000`. |
| `AI_BASE_URL` | tidak | Endpoint OpenAI-compatible, default `https://ai.sumopod.com/v1`. |
| `AI_API_KEY` | tidak | Kunci API. Tanpa ini aplikasi tetap jalan (mode lokal, tanpa AI). |
| `AI_MODEL_TEXT` | tidak | Model teks untuk kategorisasi dan narasi prediksi. |
| `AI_MODEL_VISION` | tidak | Model vision untuk OCR struk. |
| `QRIS_STATIC` | untuk langganan | Payload QRIS statis GoPay Merchant. Diisi lewat `node scripts/qris-import.mjs <gambar-di-luar-repo>`; jangan ditulis manual atau di-commit. |
| `ADMIN_EMAILS` | untuk langganan | Daftar email admin dipisah koma (tanpa beda huruf besar/kecil). Diisi lewat `node scripts/admin-emails.mjs <email>`. |

Jangan commit `.env`. Hanya `.env.example` (nama variabel, tanpa nilai asli)
yang masuk repo.

## Menjalankan

```bash
npm run dev        # http://localhost:3000
npm run build      # build produksi
npm run start      # jalankan hasil build
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # unit test Vitest
```

Perintah database:

```bash
npm run db:migrate   # prisma migrate dev
npm run db:seed      # isi ulang data demo (kondisi "aman")
npm run db:reset     # reset database + seed
npm run db:studio    # Prisma Studio
```

Seed demo punya tiga kondisi siap coba:

```bash
npm run db:seed -- --scenario=aman     # cukup sampai akhir bulan
npm run db:seed -- --scenario=kuning   # habis di 5 hari terakhir bulan
npm run db:seed -- --scenario=merah    # habis lebih awal + anggaran terlampaui
SEED_SCENARIO=merah npm run db:seed    # alternatif lewat env
```

Seed membuat ~100 hari transaksi (termasuk tagihan rutin kos tanggal 10 dan
pulsa tanggal 3) supaya prediksi dan deteksi tagihan punya riwayat cukup. Ganti
kondisi kapan saja dengan menjalankan ulang perintah di atas; akun demo
`demo@savemoney.id` dibuat ulang.

Untuk mencoba modul usaha, pilih jenis usaha saat seed:

```bash
npm run db:seed -- --usaha=warung     # sembako, stok barang
npm run db:seed -- --usaha=laundry    # jasa cuci + alur pesanan
npm run db:seed -- --usaha=makanan    # menu harian
npm run db:seed -- --usaha=lainnya    # jasa cetak/ATK
```

Seed usaha mengisi 12 hari transaksi, produk + stok awal, pelanggan, pengeluaran,
dan satu tutup kasir. Untuk laundry, pesanan tersebar di status diterima,
diproses, dan siap diambil supaya alur bisa dicoba.

## Deploy Cloudflare (D1) — lokal

Folder ini adalah salinan deploy. Database aplikasi adalah D1, bukan SQLite,
jadi `npm run dev` tidak dipakai di sini; pakai `preview` (workerd lokal).

Persiapan sekali:

```bash
cp wrangler.jsonc.example wrangler.jsonc   # isi database_id (lokal: bebas)
cp .dev.vars.example .dev.vars             # isi SESSION_SECRET 32+ karakter
npm run db:seed:local                      # migrasi + 5 akun demo ke D1 lokal
```

Perintah satu per satu, kalau ingin menjalankan sendiri:

```bash
npm run db:migrate:local   # terapkan migrations/*.sql ke D1 lokal
npm run db:seed:all        # isi prisma/dev.db (SQLite) dengan 5 akun demo
node scripts/dump-seed-sql.mjs            # dev.db → .wrangler/seed-demo.sql
node scripts/seed-d1.mjs                  # terapkan seed ke D1 lokal
```

`scripts/seed-d1.mjs` menolak target remote kecuali diberi `--remote --allow-remote`
(seed menghapus lalu mengisi ulang tabel, jadi jangan sampai kena D1 produksi
karena salah salin perintah).

Akun demo (kata sandi `demo1234`):

| Email | Peran |
|---|---|
| `demo@savemoney.id` | mahasiswa, data lengkap |
| `mahasiswa@savemoney.id` | mahasiswa, anggaran acara + split bill |
| `warung@savemoney.id` | pedagang warung |
| `laundry@savemoney.id` | pedagang laundry |
| `makanan@savemoney.id` | pedagang makanan (pre-order) |

Build dan pratinjau:

```bash
npm run build:worker   # next build + bundling OpenNext → .open-next/worker.js
npm run preview        # build ulang lalu workerd di http://localhost:8787
npm run preview:only   # pakai .open-next yang sudah ada
```

Uji preview tanpa browser (jalankan saat `preview`/`preview:only` hidup):

```bash
npm run preview:smoke       # login 5 akun demo + buka 24 halaman, cek status 200
npm run preview:write-test  # daftar 1 akun sekali pakai, cek redirect /onboarding
```

`preview:smoke` hanya memakai HTTP (fetch) ke `http://localhost:8787`; tidak
membuka browser. Skrip ini keluar dengan kode 1 kalau ada halaman gagal.
`preview:write-test` menambah satu baris `User` di D1 lokal — kembalikan data
demo dengan `npm run db:seed:local` kalau ingin bersih lagi.

Deploy sungguhan (butuh akun Cloudflare, tidak dijalankan otomatis): lihat
`DEPLOY-CLOUDFLARE.md`.

## Langganan berbayar (QRIS dinamis + persetujuan admin)

Fondasi langganan ada di `src/lib/payments/`:

| Berkas | Isi |
| --- | --- |
| `qris.ts` | Parser TLV EMVCo, CRC16-CCITT (poly `0x1021`, init `0xFFFF`), ubah QRIS statis (tag 01 = `11`) jadi dinamis (tag 01 = `12`) dengan nominal di tag 54. Fungsi murni. |
| `provider.ts` | Antarmuka `PaymentProvider` (`createPayment`, `getStatus`) + registry. Implementasi bawaan `manual-qris`; adapter lain (Midtrans/SumoPod) cukup mendaftar lewat `registerPaymentProvider`. |
| `payments.ts` | Tagihan & persetujuan: nominal = harga paket + kode unik 101-999 (tidak bentrok dengan tagihan PENDING lain), maksimal 5 PENDING per pengguna, kedaluwarsa 30 menit, persetujuan idempoten tanpa `$transaction`. |
| `config.ts` | Membaca `QRIS_STATIC` dan `ADMIN_EMAILS` dari environment (tidak pernah ditulis di kode/log). |

Tabel `Plan`, `Subscription`, `Payment` dibuat oleh `migrations/0002_langganan.sql`,
yang juga meng-INSERT dua paket bawaan (Pro Bulanan Rp15.000/30 hari dan Pro
Tahunan Rp150.000/365 hari) sehingga D1 jarak jauh tidak perlu seed.

Menyiapkan rahasia langganan (lokal, lewat `wrangler dev`/preview):

```bash
node scripts/qris-import.mjs "C:/path/di-luar-repo/qris.png"   # decode QR → validasi → tulis QRIS_STATIC
node scripts/admin-emails.mjs admin@contoh.com                 # tulis ADMIN_EMAILS
```

`qris-import.mjs` menolak gambar di dalam repo, hanya mencetak panjang teks dan
6 karakter pertama QR, serta menulis `QRIS_STATIC` ke `.dev.vars` dan
`.qris-static.txt` (keduanya diabaikan git). Terapkan migrasi ke D1 lokal:

```bash
npm run db:migrate:local
```

Untuk D1 jarak jauh (jalankan sendiri saat siap): `npm run db:migrate:remote`,
lalu `npx wrangler secret put QRIS_STATIC` dan `npx wrangler secret put ADMIN_EMAILS`.

Persetujuan pembayaran memakai update bersyarat `PENDING → PAID` (hanya satu
pemanggil yang berhasil), lalu membuat baris `Subscription` dengan `paymentId`
unik dan mengisi `grantedAt`. Bila langkah perpanjangan gagal, panggil
`approvePayment` lagi — tidak akan memperpanjang dua kali. Perpanjangan
menyambung dari `endsAt` langganan yang masih aktif.

Halaman dan pembatasan fitur:

| Rute / modul | Isi |
| --- | --- |
| `/langganan` | Daftar paket dari tabel `Plan` (Gratis, Pro Bulanan, Pro Tahunan), status langganan saat ini, tombol berlangganan lewat Server Action. |
| `/langganan/bayar/[id]` | QR dinamis SVG (`qrcode-generator@2.0.4`, JS murni tanpa canvas/native), nominal total + keterangan "termasuk kode unik Rp…", hitung mundur 30 menit, tombol buat ulang saat kedaluwarsa, kolom catatan opsional (maks 200 karakter), status dicek ulang dari server tiap 15 detik. Bila `QRIS_STATIC` kosong tampil pesan ramah. |
| `/admin/pembayaran` | Khusus email di `ADMIN_EMAILS`, kini di area `/admin` (sidebar admin sendiri). Pemeriksaan di server pada halaman (`requireAdminPage`) dan aksi (`requireAdminAction`); non-admin dapat 404. Daftar PENDING dengan tombol Setujui/Tolak + riwayat terbaru. |
| `src/lib/subscription/access.ts` | Satu-satunya helper pembatasan: `isPro(user)`, `getMembership(user)`, `requirePro(user, fitur)`, `PRO_FEATURES`, `PRO_FEATURE_MESSAGES`. |
| `src/lib/subscription/limits.ts` | `FREE_ACTIVE_PRODUCT_LIMIT = 20`, `activeProductLimit`, `canActivateProduct`. |
| `src/components/subscription/locked-feature.tsx` | Kartu pengganti fitur terkunci; data lama tetap tampil, hanya pembuatan/pengubahan baru yang diblokir dan diarahkan ke `/langganan?fitur=<kunci>`. |

Pembagian paket:

| Fitur | Gratis | Pro |
| --- | --- | --- |
| Mahasiswa dasar (transaksi, split bill, utang, prediksi) | ✅ | ✅ |
| Usaha dasar (kasir, produk, nota, laporan harian) | ✅ | ✅ |
| Produk aktif | maks 20 | tanpa batas |
| Anggaran acara & ekspor CSV | 🔒 | ✅ |
| Laporan mingguan & bulanan | 🔒 | ✅ |
| HPP, pre-order, tutup kasir | 🔒 | ✅ |

Data yang sudah ada tidak dihapus saat langganan berakhir; hanya pembuatan baru
di fitur Pro yang diblokir. Lencana `Gratis`/`Pro` tampil di area profil
(`AppShell`) dan di `/pengaturan`.

Tes: `src/lib/subscription/{limits,access}.test.ts`, `src/lib/auth/admin.test.ts`,
dan `src/lib/actions/subscriptions.test.ts` (pakai SQLite sementara dari
`src/test/payment-db.ts`, tidak menyentuh DB dev/D1).

## Area admin (`/admin`)

Route group `src/app/admin` punya layout sendiri (`AdminShell`: sidebar admin,
bukan `AppShell` publik), `robots: { index: false, follow: false }`, dan
`src/app/robots.ts` melarang `/admin`; tidak ada sitemap yang memuatnya. Layout
dan setiap halaman memanggil `requireAdminPage`, setiap aksi memanggil
`requireAdminAction` (non-admin 404, belum login ke `/login`). Tautan "Panel
Admin" di `AppShell` hanya dirender bila `isAdminUser(user)` benar di server.

| Rute / modul | Isi |
| --- | --- |
| `/admin` | Ringkasan: total pengguna, pengguna baru 7 hari, langganan Pro aktif, pembayaran PENDING, pendapatan PAID bulan ini (WIB) dan total dihitung dari `Plan.priceRupiah` (bukan `amountRupiah`), plus 15 aksi admin terakhir. |
| `/admin/pembayaran` | Daftar pembayaran PENDING dan riwayat (logika sama seperti Fase 8). |
| `/admin/pengguna` | Cari email/nama + paging 20 baris; hanya email, nama, mode, tanggal daftar, status Gratis/Pro dan tanggal berakhir. Form "Beri Pro" (pilih paket, catatan wajib) dan "Cabut Pro" (catatan wajib). |
| `/admin/paket` | Daftar semua paket (aktif + nonaktif) dengan form harga, durasi hari, urutan, dan status. Validasi: harga bulat positif, durasi minimal 1 hari, urutan ≥ 0. Hapus hanya untuk paket yang belum pernah dipakai (ada pembayaran/langganan → ditolak, nonaktifkan saja). Tiap perubahan tercatat di `AdminAction` (`update_plan` / `delete_plan`) dan idempoten lewat `requestKey`. |
| `/admin/log` | Riwayat `AdminAction` dengan paging 20 baris: waktu (WIB), admin, aksi, target, catatan. |
| `/admin/ai` | Status layanan AI (Sumopod) dan pemakaian AI hari ini (agregat per fitur dari `UsageCounter`: panggilan, gagal, token, kuota harian per pengguna). Dipindah dari `/pengaturan`; hanya admin. |
| `src/lib/admin/plans.ts` | `validatePlanInput`, `describePlanChanges`, `listPlansForAdmin`, `updatePlanByAdmin`, `deletePlanByAdmin`. Perubahan paket hanya untuk tagihan baru: `Payment.planPriceRupiah` & `Payment.planDurationDays` menyimpan snapshot saat tagihan dibuat, dipakai `approvePayment` dan hitungan pendapatan di `/admin`. `/langganan` tetap hanya menampilkan paket aktif (`listActivePlans`). |
| `src/lib/admin/grant.ts` | `grantProByAdmin` (memakai `computeGrantPeriod` + `getActiveSubscription`, jalur perpanjangan yang sama dengan `approvePayment`) dan `revokeProByAdmin` (set `endsAt = now`, status `EXPIRED`; data tidak dihapus). Idempoten lewat `AdminAction.requestKey` unik. |
| `src/lib/admin/users.ts` | `ADMIN_USER_SELECT` hanya `id, email, name, mode, createdAt` — admin tidak membaca transaksi, penjualan, stok, atau data keuangan pengguna. |
| `AdminAction` | Tabel `migrations/0003_admin.sql`: `id, adminEmail, adminUserId, action, targetUserId, note, requestKey (unik), createdAt`. Satu baris per aksi yang mengubah data. |

Tes: `src/lib/admin/{summary,users,plans,admin-area}.test.ts`,
`src/lib/actions/admin.test.ts`, `src/lib/actions/plans.test.ts`,
`src/lib/account/account.test.ts`, `src/lib/actions/account.test.ts`, dan
`src/lib/account/copy.test.ts` (teks keamanan/privasi akurat terhadap kode).

## Prediksi uang saku & peringatan dini

Semua angka dihitung di `src/lib/forecast` — fungsi murni tanpa Prisma dan tanpa
AI, sehingga bisa diuji unit:

1. `computeSpendStats` menghitung rata-rata harian berbobot data terbaru
   (`RECENCY_DECAY = 0.85` per hari) dan tren linear 28 hari, lalu
   `computeBurnPerDay` membatasi tren ke ±30% rata-rata agar satu hari boros
   tidak membuat proyeksi liar.
2. Tagihan rutin (kos, pulsa, langganan) dideteksi `detectScheduledExpenses` dari
   minimal dua bulan riwayat (toleransi nominal 25%, tanggal ±3 hari) dan
   dihitung pada tanggalnya, bukan dirata-ratakan. Tagihan yang sudah dibayar
   bulan ini dilewati.
3. `computeForecast` menghasilkan tanggal habis, rentang kepercayaan
   (paling cepat/paling lambat), sisa uang, sisa hari, dan batas aman per hari.

Tingkat peringatan:

| Level | Arti |
| --- | --- |
| `safe` | Proyeksi cukup sampai akhir bulan. |
| `yellow` | Proyeksi habis ≤ 5 hari sebelum akhir bulan. |
| `red` | Proyeksi habis > 5 hari sebelum akhir bulan, atau ada anggaran kategori yang terlampaui. |

Saran dihitung kode (`requiredDailyCut`, dibulatkan ke atas kelipatan Rp500),
lalu AI hanya merangkai kalimat. Tanpa `AI_API_KEY` (atau saat AI gagal/kuota
habis) dipakai templat dari `templateNarrative`.

Kasus tepi yang ditangani: data kurang dari 3 hari (`state = early_days`,
kepercayaan rendah), belum ada pengeluaran (`no_data`), uang saku belum diisi
(`no_income`), dan pemasukan tambahan bulan ini ikut menambah saldo.

Anggaran per kategori opsional: isi di **Pengaturan → Anggaran per kategori**.
Kosongkan kolom untuk menghapus anggaran kategori tersebut. Ambang "mendekati
batas" adalah 80% dari anggaran.

## Struktur folder

```
prisma/
  schema.prisma          # model User, Category, Transaction, Budget, dll.
  migrations/            # riwayat migrasi
  seed.mjs               # data demo
docs/
  PHASES.md              # rencana & status fase
  AI-SMOKE-TEST.md       # uji manual setelah API key AI terisi
src/
  app/
    (auth)/              # login, register
    (app)/               # area login: dashboard, transactions, usaha, pengaturan
    onboarding/          # isi uang saku pertama kali
    admin/               # area admin: ringkasan, pembayaran, pengguna, paket, log, ai
    api/akun/ekspor/     # unduh seluruh data akun (JSON)
    api/ai/health/       # cek konfigurasi layanan AI (khusus admin)
    api/ai/interpret/    # kalimat/transkrip -> draft kategori
    api/ai/receipt/      # foto struk -> total, tanggal, toko, item
    layout.tsx           # root layout + skrip tema
    page.tsx             # landing page
  components/
    app/                 # shell, navigasi, placeholder modul
    dashboard/           # kartu prediksi, grafik saldo, progress anggaran
    settings/            # form uang saku, kategori, anggaran, info pembayaran, hapus akun
    transactions/        # form cepat, filter, daftar, input suara
    ui/                  # button, input, card, badge, empty state
  lib/
    actions/             # server action (mutasi + validasi Zod)
    queries/             # query baca (dashboard, transaksi, prediksi)
    auth/                # sesi, password, user saat ini
    account/             # buildAccountExport, deleteAccountData (tanpa $transaction)
    ai/                  # client, prompt, interpret, receipt, narasi prediksi, kuota
    forecast/            # hitung prediksi murni + tes (tanpa Prisma/AI)
    business/            # logika usaha murni: uang, stok, nota, laporan, status
    money.ts             # parser nominal Indonesia
    date.ts              # helper WIB
    validation.ts        # skema Zod
  (proteksi route ada di layout (app) lewat requireUser; tidak ada proxy.ts)
```

## Alur data

1. Komponen server membaca user dari sesi (`lib/auth/current-user.ts`), lalu
   query Prisma lewat `lib/queries/*`.
2. Mutasi selalu lewat server action di `lib/actions/*`: validasi Zod di server,
   cek kepemilikan baris dengan `userId`, tulis ke database, lalu
   `revalidatePath` untuk dashboard/daftar transaksi.
3. Tidak ada kunci API AI di browser; semua panggilan AI terjadi di server.

## Lisensi

Proyek pribadi untuk pembelajaran. Belum ada lisensi publik.
