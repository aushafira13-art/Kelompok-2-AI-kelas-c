import "server-only";

import { getQrisStatic } from "./config";
import { QrisValidationError, toDynamicQris } from "./qris";

/**
 * Antarmuka penyedia pembayaran langganan.
 *
 * Satu-satunya implementasi saat ini adalah `manual-qris`: QRIS dinamis dibuat
 * dari QRIS statis milik merchant, lalu admin menyetujui pembayaran secara
 * manual. Adapter lain (Midtrans, SumoPod, ...) cukup mengimplementasikan
 * antarmuka ini lalu mendaftar lewat `registerPaymentProvider`; kode pemanggil
 * tidak perlu berubah.
 */

export type PaymentProviderId = "manual-qris" | (string & {});

/** Status dari sudut pandang penyedia (bukan status lokal di DB). */
export type ProviderPaymentStatus = "PENDING" | "PAID" | "EXPIRED" | "FAILED" | "UNKNOWN";

export type CreatePaymentInput = {
  /** Kode referensi unik milik tagihan lokal. */
  referenceCode: string;
  /** Total tagihan dalam rupiah (harga paket + kode unik). */
  amountRupiah: number;
  planCode: string;
  planName: string;
  expiresAt: Date;
};

export type CreatedPayment = {
  provider: PaymentProviderId;
  referenceCode: string;
  amountRupiah: number;
  /** Payload QRIS dinamis siap ditampilkan sebagai QR. */
  qrisPayload: string;
  expiresAt: Date;
};

export type ProviderStatusResult = {
  status: ProviderPaymentStatus;
  paidAt: Date | null;
};

export interface PaymentProvider {
  readonly id: PaymentProviderId;
  readonly displayName: string;
  /** Buat tagihan di penyedia (untuk manual-qris: susun payload QRIS dinamis). */
  createPayment(input: CreatePaymentInput): Promise<CreatedPayment>;
  /** Tanyakan status tagihan ke penyedia. Manual: selalu PENDING sampai admin menyetujui. */
  getStatus(referenceCode: string): Promise<ProviderStatusResult>;
}

export class PaymentProviderError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "PaymentProviderError";
    this.code = code;
  }
}

/** Implementasi manual: QRIS statis merchant + nominal, persetujuan admin. */
export const manualQrisProvider: PaymentProvider = {
  id: "manual-qris",
  displayName: "QRIS manual (verifikasi admin)",

  async createPayment(input: CreatePaymentInput): Promise<CreatedPayment> {
    const staticPayload = getQrisStatic();
    if (!staticPayload) {
      throw new PaymentProviderError(
        "QRIS_NOT_CONFIGURED",
        "QRIS_STATIC belum diisi di environment. Jalankan scripts/qris-import.mjs untuk mengimpornya.",
      );
    }
    let qrisPayload: string;
    try {
      qrisPayload = toDynamicQris(staticPayload, input.amountRupiah);
    } catch (error) {
      if (error instanceof QrisValidationError) {
        throw new PaymentProviderError(
          "QRIS_INVALID",
          `QRIS_STATIC tidak bisa dipakai (${error.code}). Impor ulang QRIS statis dari merchant.`,
        );
      }
      throw error;
    }
    return {
      provider: this.id,
      referenceCode: input.referenceCode,
      amountRupiah: input.amountRupiah,
      qrisPayload,
      expiresAt: input.expiresAt,
    };
  },

  async getStatus(): Promise<ProviderStatusResult> {
    // Tidak ada webhook: status berubah hanya lewat persetujuan admin.
    return { status: "PENDING", paidAt: null };
  },
};

export const DEFAULT_PAYMENT_PROVIDER_ID: PaymentProviderId = "manual-qris";

const registry = new Map<PaymentProviderId, PaymentProvider>();

export function registerPaymentProvider(provider: PaymentProvider): void {
  registry.set(provider.id, provider);
}

export function getPaymentProvider(id: PaymentProviderId = DEFAULT_PAYMENT_PROVIDER_ID): PaymentProvider {
  const provider = registry.get(id);
  if (!provider) {
    throw new PaymentProviderError("UNKNOWN_PROVIDER", `Penyedia pembayaran "${id}" belum terdaftar.`);
  }
  return provider;
}

export function listPaymentProviders(): PaymentProvider[] {
  return [...registry.values()];
}

registerPaymentProvider(manualQrisProvider);
