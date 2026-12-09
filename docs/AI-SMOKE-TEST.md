# Uji Asap AI Savemoney

Dokumen ini dipakai setelah `AI_API_KEY` (dan `AI_MODEL_TEXT` / `AI_MODEL_VISION`) diisi di `.env`.
Selama key masih kosong, semua langkah di bagian "Tanpa key" berlaku: fitur tetap jalan lewat
aturan kata kunci dan menampilkan pesan ramah.

## Persiapan

1. Isi `.env`:
   ```
   AI_API_KEY=isi-key-sumopod
   AI_BASE_URL=https://ai.sumopod.com/v1
   AI_MODEL_TEXT=nama-model-teks
   AI_MODEL_VISION=nama-model-vision
   ```
2. Restart `npm run dev` (server lama memegang env lama).
3. Buka `/pengaturan`, cek kartu **Layanan AI** berubah jadi "terhubung" (tombol tes mengembalikan OK).
4. Login memakai akun demo lokal (lihat tabel akun di `README.md`; kredensial tidak ditampilkan di UI).

Catatan biaya: setiap uji teks mengirim ±1 kalimat + daftar kategori (slug & nama saja). Uji struk
mengirim satu gambar JPEG yang sudah dikompres di klien (maks ±900 KB base64, sisi terpanjang 1400 px).
Tidak ada data lain yang dikirim.

## 1. Kategorisasi teks

Buka `/transactions/new`, tulis kalimat di kolom "Tulis satu kalimat", lalu tekan **Kenali otomatis**.

| Input | Hasil yang diharapkan |
| --- | --- |
| `tadi beli kopi dua puluh ribu` | Nominal 20000, kategori Makan, merchant "Kopi", catatan singkat, keyakinan ≥ 60%, tanpa peringatan |
| `ojek ke kampus 12rb` | Nominal 12000, kategori Transport, merchant mengandung "Ojek" |
| `bayar kos 800000` | Nominal 800000, kategori Kos |
| `beli pulsa 25k` | Nominal 25000, kategori Pulsa |
| `nonton bioskop 50rb` | Nominal 50000, kategori Hiburan |
| `kopi 8rb` (kalimat sangat pendek) | Nominal 8000, kategori Makan, keyakinan boleh rendah → muncul ajakan cek kategori |
| `makan siang` (tanpa nominal) | Nominal tetap kosong + pesan "Nominal belum terbaca" dari form, bukan angka karangan AI |
| `asdfgh 10rb` | Nominal 10000, kategori kosong/ragu, keyakinan rendah, minta konfirmasi |
| `beli hadiah ultah 75rb` | Kategori Sosial atau Belanja, keyakinan boleh < 60% |

Yang perlu dipastikan:

- Nominal **selalu** berasal dari parser kode. Kalau AI mengembalikan nominal berbeda, yang dipakai
  tetap hasil parser (contoh: `tadi beli kopi dua puluh ribu` harus 20000, bukan 20 atau 2).
- Kalau AI mengembalikan JSON rusak / field aneh, form tetap terisi lewat aturan kata kunci dan muncul
  pesan "Kategori ditebak dari kata kunci dulu".
- Kalau timeout (> 12 detik) atau key salah, muncul pesan ramah + fallback, bukan error mentah.

## 2. Kategorisasi suara

Klik ikon mikrofon, ucapkan kalimat yang sama, hentikan rekaman, lalu **Kenali otomatis**.

| Ucapan | Hasil yang diharapkan |
| --- | --- |
| "tadi beli kopi dua puluh ribu" | Sama seperti uji teks; sumber transaksi tercatat `voice` |
| "ojek ke kampus dua belas ribu" | Nominal 12000, kategori Transport |
| "makan malam tiga puluh lima ribu" | Nominal 35000, kategori Makan |

Browser tanpa Web Speech API (mis. Firefox) menampilkan pesan bahwa suara tidak didukung; input
manual dan tempel teks tetap bisa.

## 3. Foto struk

Buka `/transactions/new`, tekan **Ambil foto** di kartu "Foto struk", pilih kamera atau file.

| Skenario | Hasil yang diharapkan |
| --- | --- |
| Struk minimarket jelas (Indomaret/Alfamart) | Panel konfirmasi muncul: toko, tanggal, total, dan daftar item terisi; keyakinan ≥ 60% |
| Struk warung tulisan tangan | Total dan toko terisi; item boleh kosong/ sebagian; keyakinan bisa rendah |
| Struk dengan diskon/pajak | Total yang diambil adalah **total akhir** (grand total), bukan subtotal |
| Foto blur / bukan struk | Pesan "Struk terbaca tapi formatnya tidak sesuai" atau "belum bisa dibaca", lalu diarahkan isi manual |
| Gambar > 1,5 MB setelah kompresi | Ditolak dengan pesan gambar terlalu besar; coba foto ulang |

Setelah panel muncul:

1. Ubah satu item dan total untuk memastikan field bisa diedit.
2. Tekan **Isi ke form** → nominal, merchant, tanggal, dan catatan terisi di form utama.
3. Pilih kategori, simpan. Transaksi muncul di `/transactions` dengan sumber `receipt`.
4. Pastikan tidak ada file gambar tersimpan: cek `prisma/dev.db` (tidak ada kolom gambar) dan folder
   `public/` tetap tanpa unggahan baru.

Tombol **Buang** menutup panel tanpa menyimpan apa pun. Tidak ada gambar yang dikirim ulang saat simpan.

## 4. Aturan merchant

1. Catat `kopi kenangan 18rb`, biarkan AI memilih kategori (mis. Makan).
2. Ulangi kalimat serupa, ganti kategorinya ke **Sosial** (atau kategori lain), lalu simpan.
3. Catat lagi `kopi kenangan 20rb` dan tekan **Kenali otomatis**.
4. Kategori harus langsung **Sosial** tanpa menunggu AI — aturan merchant diterapkan sebelum AI.

Cek di database: `MerchantRule` bertambah satu baris untuk pasangan merchant + kategori tersebut, dan
`hitCount` naik setiap kali aturan dipakai.

## 5. Rate limit, kuota, dan penghitung

| Uji | Hasil yang diharapkan |
| --- | --- |
| Tekan "Kenali otomatis" 13× dalam 1 menit | Permintaan ke-13 ditolak dengan pesan "Terlalu banyak permintaan…", fallback lokal tetap tersedia |
| Foto struk 5× dalam 1 menit | Permintaan ke-5 ditolak dengan pesan serupa |
| Pemakaian > 80 interpret / hari | AI berhenti dipanggil, form tetap terisi lewat kata kunci + pesan bahwa kuota harian habis |
| Pemakaian > 15 struk / hari | Pesan kuota struk habis, arahkan isi manual |

`/pengaturan` → **Pemakaian AI hari ini** harus menampilkan jumlah panggilan, kegagalan, dan token
untuk masing-masing fitur, bertambah setiap kali endpoint dipanggil.

## 6. Tanpa key (kondisi sekarang)

| Uji | Hasil yang diharapkan |
| --- | --- |
| `/pengaturan` | Kartu AI: "AI belum terhubung" + penjelasan cara mengisi key |
| "Kenali otomatis" pada teks | Terisi dari aturan kata kunci, pesan "AI belum aktif — tebakan dari kata kunci" |
| Kartu foto struk | Keterangan bahwa `AI_MODEL_VISION` belum diisi, tombol foto nonaktif, arahkan isi manual |
| Endpoint langsung `POST /api/ai/interpret` | `200` dengan `aiUsed: false`, `notice` ramah |
| Endpoint langsung `POST /api/ai/receipt` | `503` dengan `code: "not_configured"` dan pesan ramah |

## 7. Kalau ada yang aneh

- **Selalu jatuh ke fallback padahal key sudah diisi** → cek `getAiConfig().configured` di `/pengaturan`;
  biasanya nama variabel salah atau server belum restart.
- **Struk selalu "belum aktif"** → `AI_MODEL_VISION` kosong; model vision terpisah dari model teks.
- **AI membalas format aneh** → schema Zod menolak, fallback dipakai, dan kegagalan tercatat di
  `UsageCounter.failures`. Coba lagi; kalau konsisten, ganti `AI_MODEL_TEXT`.
- **Kuota terasa cepat habis** → angka `AI_DAILY_QUOTA` di `src/lib/ai/usage.ts`.
