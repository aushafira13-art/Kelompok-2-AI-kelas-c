# PeluangKu — README

> Hasil Fase 1 (Fondasi). Untuk rincian masa depan lihat `docs/PLAN.md`.

## ⚠️ Catatan Jujur — PBKDF2 20.000 iterasi

**Login menggunakan PBKDF2-HMAC-SHA256 dengan 20.000 iterasi saat ini adalah KOMPROMI** yang dibuat karena:

- Batas CPU **10 ms per invocation** pada paket **Workers Free** (https://developers.cloudflare.com/workers/platform/limits/).
- Runtime Cloudflare **menghard-cap PBKDF2 pada 100.000 iterasi**.
- Pengukuran (WebCrypto, API yang sama diimplementasikan workerd): 20.000 iterasi ≈ **5,8 ms**, memenuhi batas **10 ms** dengan margin ±42%.
- OWASP 2025 merekomendasikan **600.000 iterasi** PBKDF2-HMAC-SHA256, tetapi **tidak dapat** dicapai di Workers gratis.

**Untuk produksi (bukan demo kuliah):** perkuat dengan:

- Naikkan iterasi ke **60.000–100.000** jika batas CPU diperbesar/plan diupgrade, atau
- Geser ke **login tanpa password** (login OAuth SSO, misal GitHub/Google/Email kampus) yang tidak memerlukan KDF berberat.

Ganti nilai `AUTH_PBKDF2_ITERATIONS` di `src/config/auth.ts`.

---

## Arsitektur (ringkas)

- Frontend: Vite + React + TypeScript + Tailwind (SPA, Klien) — akan ditambahkan di Fase 2.
- Backend: **Cloudflare Worker (Hono)** + **D1 (SQLite)** + **KV (cache/state)**.
- Deployment: **GitHub integration (dashboard OAuth, tanpa API token)** — lihat [Cara Deploy](#cara-deploy).
- Payment: Midtrans Snap (SANDBOX).

---

## Cara menjalankan lokal

1. Instal dependensi: `npm install`
2. Siapkan Cloudflare (lihat [Persiapan](#persiapan-untuk-cloudflare) — salah satunya isi `database_id` di `wrangler.toml`).
3. Login wrangler (satu kali): `npx wrangler login`
4. Jalankan: `npm run dev`. Migrasi D1 + seed otomatis dijalankan saat Worker startup.
5. Buka: `http://localhost:8787/api/health`

> Migrasi dan seed juga bisa dijalankan manual: `npx wrangler d1 execute peluangku --file=src/migrations/0001_init.sql` (migrasi) dan seed via `npx wrangler d1 execute` dengan SQL dari `src/seed.ts`.

## Persiapan untuk Cloudflare (butuh akun Cloudflare)

1. Buat akun di https://dash.cloudflare.com.
2. Buka **Workers & Pages** → **Create application** → **Workers**.
3. Nama worker: `peluangku`. Klik Deploy.
4. Buka tab **Settings** → **D1** → **Create database** → nama `peluangku`. Catat `database ID`.
5. (Opsional) Buat KV namespace `peluangku-cache` untuk cache/state.
6. Isi `wrangler.toml`: `database_id = "<id dari langkah 4>"`.
7. Buka **Workers & Pages → peluangku → Settings → Environment variables**; isi var non-secret (misal `ITEMS_PER_PAGE=12`). **Jangan isi yang bersifat rahasia di sini** — rahasia ada di GitHub Secrets.

---

## Cara Deploy (otomatis via Git integration — dashboard, tanpa API token)

> Dokumentasi: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/

1. **Buat repo GitHub** dan upload kode (atau `git remote add origin <url>`).
2. Buka **https://dash.cloudflare.com** → login → **Workers & Pages**.
3. Klik **Create application** → **Workers**.
4. Nama: `peluangku` → klik **Deploy whitelisted routes**.
5. Buka worker → **Settings** → **Builds** → **Connect**.
6. Pilih **GitHub** → izinkan akses Cloudflare (OAuth, tanpa token API).
7. Pilih repository → **Begin setup**.
8. **Deploy command**: `npx wrangler deploy` (build command kosong/None untuk SPA).
9. **Save and Deploy**.
10. Push ke branch `main` → Cloudflare **deploy otomatis**.

> Log build: **Workers & Pages → peluangku → Deployments**.

---

## Konfigurasi (Environment & Secret)

Setiap variabel rahasia (Midtrans server key, API key AI, dll.) **jangan pernah** dimasukkan ke repo.

### Pilihan A — dari Cloudflare dashboard (direkomendasikan, tanpa token)

Worker → **Settings** → **Environment variables** → tambah `MIDTRANS_SERVER_KEY`, `AI_API_KEY`, set **Secret = true**. Simpan. Deploy otomatis akan memuat via Cloudflare secrets.

### Pilihan B — via GitHub Actions + wrangler (tanpa dashboard)

Jika ingin `wrangler deploy` dari CI, buat Cloudflare API token dengan izin `Workers: Edit`, lalu simpan sebagai **GitHub Secrets**:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_WORKER_NAME`

---

## Uji pembayaran sandbox (Midtrans, demo)

Lihat `docs/PLAN.md` bagian **7.4** (card `4811 1111 1111 1114`, OTP `112233`, dst). Konfigurasi harga di `config/pricing.ts` (semua angka **ASUMSI / perlu validasi survei**).

## Seed data

Lokasi `src/seed.ts`. Data semu (dummy) dengan label **"Data contoh untuk demo"**: 24 peluang lintas kategori, 6 perusahaan, 10 artikel. Seed dijalankan otomatis saat Worker startup.

## Batasan & roadmap

- **Login password: demo-only** (PBKDF2 20.000 iterasi — kompromi batas CPU Free). Produksi: OAuth/SSO. (Lihat [PBKDF2 note](#-catatan-jujur---pbkdf2-20000-iterasi).)
- AI: fallback rules aktif; API key AI perlu di Cloudflare secrets.
- UI mode: terang (mode gelap opsional di Fase 6).

## Dashboard & Troubleshooting

- Health: `/api/health`
- Deploy otomatis menjalankan migrasi + seed di awal startup.
- Build log: Workers & Pages → peluangku → Deployments.
- Batas gratis: https://developers.cloudflare.com/workers/platform/limits/ (100.000 req/hari, 10 ms CPU/invokasi).

<!-- Tautan website live & repositori akan diisi setelah Fase 2 selesai. -->
