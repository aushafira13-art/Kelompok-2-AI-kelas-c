import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { crc16Ccitt, inspectQris, readQrisAmount } from "./qris";
import {
  getPaymentProvider,
  listPaymentProviders,
  manualQrisProvider,
  PaymentProviderError,
  registerPaymentProvider,
  type PaymentProvider,
} from "./provider";

function tlv(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, "0")}${value}`;
}

/** QRIS statis sintetis (data karangan sendiri, bukan milik siapa pun). */
function syntheticStatic(): string {
  const body =
    tlv("00", "01") +
    tlv("01", "11") +
    tlv("26", tlv("00", "ID.CO.QRIS.WWW") + tlv("01", "936000000000000001") + tlv("03", "UMI")) +
    tlv("52", "5812") +
    tlv("53", "360") +
    tlv("58", "ID") +
    tlv("59", "WARUNG CONTOH") +
    tlv("60", "JAKARTA");
  const withCrc = `${body}6304`;
  return `${withCrc}${crc16Ccitt(withCrc)}`;
}

const ORIGINAL_QRIS = process.env.QRIS_STATIC;

describe("payments/provider: manual-qris", () => {
  beforeEach(() => {
    process.env.QRIS_STATIC = syntheticStatic();
  });

  afterEach(() => {
    if (ORIGINAL_QRIS === undefined) delete process.env.QRIS_STATIC;
    else process.env.QRIS_STATIC = ORIGINAL_QRIS;
  });

  it("membuat QRIS dinamis dengan nominal sesuai total tagihan", async () => {
    const expiresAt = new Date("2026-12-17T04:00:00.000Z");
    const created = await manualQrisProvider.createPayment({
      referenceCode: "SUB-20261217-AAAA",
      amountRupiah: 15_123,
      planCode: "pro-bulanan",
      planName: "Pro Bulanan",
      expiresAt,
    });

    expect(created.provider).toBe("manual-qris");
    expect(created.referenceCode).toBe("SUB-20261217-AAAA");
    expect(created.amountRupiah).toBe(15_123);
    expect(created.expiresAt).toEqual(expiresAt);
    expect(inspectQris(created.qrisPayload)).toMatchObject({
      valid: true,
      kind: "dynamic",
      amountRupiah: 15123,
    });
    expect(readQrisAmount(created.qrisPayload)).toBe(15123);
    expect(created.qrisPayload).not.toBe(syntheticStatic());
  });

  it("menolak bila QRIS_STATIC belum diisi (tanpa membocorkan nilai env)", async () => {
    delete process.env.QRIS_STATIC;
    await expect(
      manualQrisProvider.createPayment({
        referenceCode: "SUB-20261217-BBBB",
        amountRupiah: 15_000,
        planCode: "pro-bulanan",
        planName: "Pro Bulanan",
        expiresAt: new Date(),
      }),
    ).rejects.toMatchObject({ name: "PaymentProviderError", code: "QRIS_NOT_CONFIGURED" });
  });

  it("menolak QRIS_STATIC yang rusak atau bukan QRIS statis", async () => {
    process.env.QRIS_STATIC = "bukan-qris-sama-sekali";
    await expect(
      manualQrisProvider.createPayment({
        referenceCode: "SUB-20261217-CCCC",
        amountRupiah: 15_000,
        planCode: "pro-bulanan",
        planName: "Pro Bulanan",
        expiresAt: new Date(),
      }),
    ).rejects.toMatchObject({ code: "QRIS_INVALID" });
  });

  it("getStatus selalu PENDING karena persetujuan dilakukan admin", async () => {
    await expect(manualQrisProvider.getStatus("SUB-20261217-DDDD")).resolves.toEqual({
      status: "PENDING",
      paidAt: null,
    });
  });
});

describe("payments/provider: registry", () => {
  it("manual-qris terdaftar sebagai provider bawaan", () => {
    expect(getPaymentProvider()).toBe(manualQrisProvider);
    expect(getPaymentProvider("manual-qris")).toBe(manualQrisProvider);
    expect(listPaymentProviders().map((provider) => provider.id)).toContain("manual-qris");
  });

  it("provider tak dikenal melempar PaymentProviderError", () => {
    expect(() => getPaymentProvider("tidak-ada")).toThrow(PaymentProviderError);
  });

  it("adapter baru bisa didaftarkan tanpa mengubah kode pemanggil", async () => {
    const custom: PaymentProvider = {
      id: "uji-adapter",
      displayName: "Adapter uji",
      async createPayment(input) {
        return {
          provider: "uji-adapter",
          referenceCode: input.referenceCode,
          amountRupiah: input.amountRupiah,
          qrisPayload: "PAYLOAD-UJI",
          expiresAt: input.expiresAt,
        };
      },
      async getStatus() {
        return { status: "PAID", paidAt: new Date("2026-12-17T00:00:00.000Z") };
      },
    };
    registerPaymentProvider(custom);
    expect(getPaymentProvider("uji-adapter")).toBe(custom);
  });
});
