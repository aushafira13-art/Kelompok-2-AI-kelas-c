/**
 * Aturan kata kunci sederhana untuk menebak kategori dari teks pengeluaran.
 * Dipakai Fase 2 sebagai pengganti AI: cepat, offline, dan mudah diperluas.
 * Urutan penting — kata kunci pertama yang cocok menang.
 */

const RULES: Array<{ slug: string; keywords: string[] }> = [
  {
    slug: "usaha",
    keywords: ["stok", "modal", "jualan", "kulakan", "supplier", "kemasan", "ongkir", "iklan", "usaha"],
  },
  {
    slug: "kos",
    keywords: ["kos", "sewa", "listrik", "air", "wifi", "laundry", "kontrakan", "asrama"],
  },
  {
    slug: "transport",
    keywords: [
      "ojek",
      "gojek",
      "grab",
      "bensin",
      "parkir",
      "angkot",
      "bus",
      "kereta",
      "tol",
      "tiket",
      "travel",
      "bengkel",
      "motor",
      "mobil",
      "ongkos",
    ],
  },
  {
    slug: "pulsa",
    keywords: ["pulsa", "kuota", "telkomsel", "indosat", "smartfren", "paket data"],
  },
  {
    slug: "kuliah",
    keywords: ["print", "fotokopi", "buku", "tugas", "kampus", "seminar", "praktikum", "atk"],
  },
  {
    slug: "kesehatan",
    keywords: ["apotek", "obat", "vitamin", "dokter", "klinik", "rumah sakit", "masker", "gym"],
  },
  {
    slug: "hiburan",
    keywords: ["bioskop", "nonton", "netflix", "spotify", "game", "konser", "karaoke", "liburan"],
  },
  {
    slug: "belanja",
    keywords: [
      "indomaret",
      "alfamart",
      "belanja",
      "supermarket",
      "minimarket",
      "shopee",
      "tokopedia",
      "lazada",
      "baju",
      "sepatu",
    ],
  },
  {
    slug: "sosial",
    keywords: ["kado", "patungan", "donasi", "sumbangan", "arisan", "kondangan", "nikahan"],
  },
  {
    slug: "makan",
    keywords: [
      "bakso",
      "mie",
      "nasi",
      "ayam",
      "sate",
      "martabak",
      "warteg",
      "kantin",
      "kopi",
      "teh",
      "jajan",
      "makan",
      "minum",
      "geprek",
      "roti",
      "indomie",
      "gorengan",
      "sarapan",
    ],
  },
];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Tebak slug kategori dari teks bebas. Null bila tidak ada yang cocok.
 * Memakai batas kata agar "kos" tidak cocok dengan "kosmetik".
 */
export function suggestCategorySlug(text: string): string | null {
  const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (!normalized) return null;

  for (const rule of RULES) {
    for (const keyword of rule.keywords) {
      const pattern = new RegExp(`\\b${escapeRegExp(keyword)}\\b`);
      if (pattern.test(normalized)) return rule.slug;
    }
  }

  return null;
}
