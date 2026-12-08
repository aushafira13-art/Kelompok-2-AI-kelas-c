import type { BusinessType, ProductKind, SaleStatus } from "./types";

/**
 * Template jenis usaha. Tabel inti sama untuk semua jenis; template hanya
 * mengatur istilah, fitur yang tampil, dan kategori pengeluaran bawaan.
 */
export type BusinessTemplate = {
  type: BusinessType;
  label: string;
  tagline: string;
  /** Istilah untuk entitas yang dijual. */
  itemNoun: string;
  itemNounPlural: string;
  /** Jenis produk bawaan saat menambah item. */
  defaultKind: ProductKind;
  /** Satuan yang disarankan (pengguna tetap bisa mengetik sendiri). */
  units: string[];
  features: {
    stock: "off" | "optional" | "primary";
    /** Catatan sisa/terbuang saat tutup (makanan). */
    wasteLog: boolean;
    /** Order dengan alur status dan nomor nota (laundry). */
    orders: boolean;
    /** Pre-order pelanggan: tanggal ambil/kirim, DP, kabari via WA (makanan/lainnya). */
    preorder: boolean;
    /** Kasbon pelanggan tetap (warung). */
    kasbon: boolean;
    /** Laporan harian ringkas di beranda. */
    dailyReport: boolean;
  };
  expenseCategories: string[];
};

export const BUSINESS_TEMPLATES: Record<BusinessType, BusinessTemplate> = {
  warung: {
    type: "warung",
    label: "Warung / Toko",
    tagline: "Stok, harga jual, dan kasbon pelanggan tetap.",
    itemNoun: "Barang",
    itemNounPlural: "Barang",
    defaultKind: "product",
    units: ["pcs", "bungkus", "dus", "kg", "liter"],
    features: { stock: "primary", wasteLog: false, orders: false, preorder: false, kasbon: true, dailyReport: true },
    expenseCategories: ["Kulakan", "Listrik", "Sewa", "Gaji", "Plastik/kemasan", "Transport", "Lainnya"],
  },
  laundry: {
    type: "laundry",
    label: "Laundry",
    tagline: "Order per kg/pcs dengan status cucian dan nota.",
    itemNoun: "Layanan",
    itemNounPlural: "Layanan",
    defaultKind: "service",
    units: ["kg", "pcs"],
    features: { stock: "off", wasteLog: false, orders: true, preorder: false, kasbon: false, dailyReport: true },
    expenseCategories: [
      "Deterjen",
      "Pewangi",
      "Plastik/kemasan",
      "Listrik/air",
      "Sewa",
      "Gaji",
      "Lainnya",
    ],
  },
  makanan: {
    type: "makanan",
    label: "Makanan / Minuman",
    tagline: "Menu harian, porsi, dan catatan sisa.",
    itemNoun: "Menu",
    itemNounPlural: "Menu",
    defaultKind: "menu",
    units: ["porsi", "pcs", "bungkus", "gelas"],
    features: { stock: "optional", wasteLog: true, orders: false, preorder: true, kasbon: false, dailyReport: true },
    expenseCategories: ["Bahan baku", "Gas", "Listrik/air", "Kemasan", "Sewa", "Gaji", "Lainnya"],
  },
  lainnya: {
    type: "lainnya",
    label: "Usaha lainnya",
    tagline: "Versi ringan untuk jualan kecil-kecilan.",
    itemNoun: "Produk",
    itemNounPlural: "Produk",
    defaultKind: "product",
    units: ["pcs", "bungkus", "dus", "kg", "liter"],
    features: { stock: "optional", wasteLog: false, orders: false, preorder: true, kasbon: false, dailyReport: false },
    expenseCategories: ["Modal/bahan", "Operasional", "Transport", "Lainnya"],
  },
};

export function getTemplate(type: string | null | undefined): BusinessTemplate {
  if (type && type in BUSINESS_TEMPLATES) return BUSINESS_TEMPLATES[type as BusinessType];
  return BUSINESS_TEMPLATES.lainnya;
}

export function templateLabel(type: string | null | undefined): string {
  return getTemplate(type).label;
}

/** Fitur yang tampil di UI berdasarkan template + mode pengguna. */
export function templateFeatures(type: string | null | undefined) {
  return getTemplate(type).features;
}

/** Semua jenis usaha untuk pemilih di onboarding/pengaturan. */
export const BUSINESS_TYPE_OPTIONS = (Object.keys(BUSINESS_TEMPLATES) as BusinessType[]).map((value) => ({
  value,
  label: BUSINESS_TEMPLATES[value].label,
  tagline: BUSINESS_TEMPLATES[value].tagline,
}));

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  paid: "Lunas",
  partial: "DP",
  unpaid: "Belum bayar",
  cancelled: "Dibatalkan",
};
