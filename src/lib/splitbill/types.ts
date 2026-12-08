/**
 * Tipe untuk perhitungan split bill. Semua nominal dalam rupiah bulat.
 * Fungsi di modul ini murni (tanpa database) supaya mudah diuji.
 */

export type SplitMode = "equal" | "items";

export type SplitParticipantInput = {
  /** Kunci stabil di dalam satu perhitungan (mis. id kontak atau "host"). */
  key: string;
  name: string;
};

export type SplitItemInput = {
  name: string;
  amount: number;
  /** Kunci peserta yang ikut menanggung item ini. */
  participantKeys: string[];
};

export type SplitInput = {
  mode: SplitMode;
  participants: SplitParticipantInput[];
  /** Dipakai mode "equal": total belanja sebelum pajak & service. */
  total?: number;
  /** Dipakai mode "items". */
  items?: SplitItemInput[];
  taxPercent?: number;
  servicePercent?: number;
};

export type SplitParticipantResult = {
  key: string;
  name: string;
  /** Bagian dari subtotal (sebelum pajak & service). */
  baseAmount: number;
  taxShare: number;
  serviceShare: number;
  /** Total yang harus dibayar peserta ini. */
  amount: number;
};

export type SplitItemResult = {
  name: string;
  amount: number;
  shares: { key: string; name: string; amount: number }[];
};

export type SplitResult = {
  mode: SplitMode;
  subtotal: number;
  taxPercent: number;
  servicePercent: number;
  taxAmount: number;
  serviceAmount: number;
  totalAmount: number;
  participants: SplitParticipantResult[];
  items: SplitItemResult[];
  /** Masalah yang perlu ditampilkan ke pengguna, bukan error fatal. */
  warnings: string[];
};

export const MAX_PARTICIPANTS = 30;
export const MAX_ITEMS = 60;
export const MAX_PERCENT = 100;
