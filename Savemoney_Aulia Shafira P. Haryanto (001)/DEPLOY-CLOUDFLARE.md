# Deploy Savemoney ke Cloudflare Workers

Salinan deploy proyek Savemoney. Tahap 1 (berkas ini) **belum** build dan belum
deploy — hanya menyiapkan kode + konfigurasi.

Asal: `C:/Users/ASUS/savemoney` (branch `main`, commit saat penyalinan). Acuan
patch: `C:/Users/ASUS/savemoney-cf-spike` (spike yang sudah terbukti jalan di
workerd lokal).

---

## 1. Yang berbeda dari versi SQLite lokal

| Area | Perubahan |
|---|---|
| Database | `src/lib/db.ts` memakai `PrismaClient` + `@prisma/adapter-d1`, dibuat malas dari binding `DB` (`getCloudflareContext()`). Tanpa binding, error-nya jelas. |
| Password | `src/lib/auth/password.ts` memakai PBKDF2-HMAC-SHA256 (WebCrypto, 100.000 iterasi), format `pbkdf2$iter$salt$hash`. Hash bcrypt lama tetap diverifikasi sekali lalu otomatis ditulis ulang saat login berhasil. |
| Rate limit | `src/lib/rate-limit.ts` menyimpan hitungan di tabel `RateLimitHit` (D1) dengan satu statement `INSERT ... ON CONFLICT ... RETURNING`. Fallback in-memory hanya untuk tes/`next dev`. Fungsi jadi async. |
| Middleware | `src/proxy.ts` dihapus. Proteksi halaman tetap lewat `src/app/(app)/layout.tsx` → `requireUser()` (DAL memverifikasi JWT). |
| Transaksi | Kelima `prisma.$transaction` diganti urutan tulis idempoten: register (user → settings → kategori, dengan kompensasi hapus user), onboarding (profil → usaha / uang saku), profil (user → pemasukan), anggaran (upsert dulu → hapus yang dikosongkan). Logika perencanaannya di `src/lib/actions/idempotent.ts` dan dites vitest. |
| Seed | `prisma/seed.mjs` memakai PBKDF2, bukan bcrypt. |

Konsekuensi: tidak ada jaminan all-or-nothing. Semua alur di atas aman dikirim
ulang; pendaftaran memakai kompensasi manual (hapus user yatim).

---

## 2. Berkas konfigurasi (jangan di-commit)

| Berkas | Isi |
|---|---|
| `wrangler.jsonc` | binding `DB` (D1) + `ASSETS`, `nodejs_compat`, observability. **Diabaikan git** karena berisi `database_id`. Salin dari `wrangler.jsonc.example`. |
| `.dev.vars` | secret untuk `preview` lokal. Diabaikan git. Salin dari `.dev.vars.example`. |
| `cloudflare-env.d.ts` | hasil `npm run cf-typegen`. Diabaikan git. |
| `.env` | hanya untuk Prisma CLI lokal (migrate/studio) dan seed SQLite. Diabaikan git. |

```bash
cp wrangler.jsonc.example wrangler.jsonc
cp .dev.vars.example .dev.vars
npm run cf-typegen
```

---

## 3. Migrasi skema ke D1

`prisma migrate dev` tidak bisa dipakai untuk D1. SQL dibuat dari schema:

```bash
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma \
  --script > migrations/0001_init.sql
```

Perubahan schema berikutnya:

```bash
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma --script > migrations/0002_xxx.sql
```

Terapkan: `npm run db:migrate:local` (SQLite di `.wrangler/state`) atau
`npm run db:migrate:remote` (D1 Cloudflare).

---

## 4. Langkah deploy (Anda jalankan sendiri)

```bash
npx wrangler login
npx wrangler d1 create savemoney-db        # salin database_id ke wrangler.jsonc
npm run db:migrate:remote
npx wrangler secret put SESSION_SECRET     # nilai dari: openssl rand -base64 48
npx wrangler secret put AI_API_KEY         # opsional
npm run deploy
```

Workers Paid ($5/bulan) praktis wajib: batas CPU 10 ms di paket Free tidak cukup
untuk SSR Next.js.

---

## 5. Pengembangan lokal

`next dev` tidak bisa lagi dipakai karena tidak ada binding D1. Pakai:

```bash
npm run preview        # build worker + workerd di :8787
npm run preview:only   # kalau .open-next sudah ada
```

`npm run db:seed` masih menulis ke SQLite lokal (`DATABASE_URL` di `.env`) untuk
keperluan Prisma Studio; seed ke D1 belum disiapkan.

---

## 6. Status tahap

- [x] Salin kode, adapter D1, PBKDF2 + rehash, rate limit D1, hapus `proxy.ts`
- [x] Ganti 5 `$transaction` + tes
- [x] Contoh konfigurasi tanpa rahasia/`database_id`
- [ ] `next build` / bundling OpenNext (tahap berikutnya)
- [ ] Pratinjau workerd + uji alur
- [ ] Seed ke D1
- [ ] Deploy
