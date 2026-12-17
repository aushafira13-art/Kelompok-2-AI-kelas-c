import { describe, expect, it } from "vitest";
import {
  assertStaticQris,
  crc16Ccitt,
  inspectQris,
  isCrcValid,
  isStaticQris,
  parseTlv,
  QrisValidationError,
  readQrisAmount,
  serializeTlv,
  setQrisAmount,
  toDynamicQris,
} from "./qris";

/**
 * Payload QRIS SINTETIS untuk tes. Merchant, NMID, kota, dan angka di sini
 * dikarang sendiri — bukan data QRIS milik siapa pun.
 */
function tlv(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, "0")}${value}`;
}

function finish(body: string): string {
  const withCrcTag = `${body}6304`;
  return `${withCrcTag}${crc16Ccitt(withCrcTag)}`;
}

function syntheticEntries(method: "11" | "12" = "11"): [string, string][] {
  const merchantAccount = [
    tlv("00", "ID.CO.QRIS.WWW"),
    tlv("01", "936000000000000001"),
    tlv("02", "936000000000000001"),
    tlv("03", "UMI"),
  ].join("");
  const additional = [tlv("05", "TES01"), tlv("07", "TIDAK-ASLI")].join("");
  return [
    ["00", "01"],
    ["01", method],
    ["26", merchantAccount],
    ["52", "5812"],
    ["53", "360"],
    ["58", "ID"],
    ["59", "WARUNG CONTOH"],
    ["60", "JAKARTA"],
    ["61", "10110"],
    ["62", additional],
  ];
}

function withAmount(entries: [string, string][], amount: string): [string, string][] {
  const next: [string, string][] = [];
  let inserted = false;
  for (const [tag, value] of entries) {
    if (!inserted && Number(tag) > 54) {
      next.push(["54", amount]);
      inserted = true;
    }
    next.push([tag, value]);
  }
  return next;
}

function syntheticStatic(entries: [string, string][] = syntheticEntries()): string {
  return finish(entries.map(([tag, value]) => tlv(tag, value)).join(""));
}

describe("qris: CRC16-CCITT", () => {
  it("cocok dengan vektor uji standar CCITT-FALSE", () => {
    expect(crc16Ccitt("123456789")).toBe("29B1");
    expect(crc16Ccitt("")).toBe("FFFF");
  });

  it("crc valid pada payload sintetis, salah bila satu karakter diubah", () => {
    const payload = syntheticStatic();
    expect(isCrcValid(payload)).toBe(true);
    const broken = payload.replace("WARUNG CONTOH", "WARUNG CONTOJ");
    expect(isCrcValid(broken)).toBe(false);
  });

  it("menolak CRC tag 63 yang bukan 4 digit heksadesimal", () => {
    const payload = syntheticStatic();
    const bad = `${payload.slice(0, -4)}ZZZZ`;
    expect(isCrcValid(bad)).toBe(false);
    expect(() => assertStaticQris(bad)).toThrow(QrisValidationError);
  });
});

describe("qris: TLV", () => {
  it("parse lalu serialize menghasilkan payload yang sama", () => {
    const payload = syntheticStatic();
    const entries = parseTlv(payload);
    expect(entries[0]).toEqual({ tag: "00", value: "01" });
    expect(entries[entries.length - 1]?.tag).toBe("63");
    expect(serializeTlv(entries)).toBe(payload);
  });

  it("menolak struktur rusak: terpotong, sisa karakter, tag tidak urut, tag ganda", () => {
    expect(() => parseTlv("")).toThrow(/kosong/i);
    expect(() => parseTlv("0002019905ab")).toThrow(/melebihi panjang|terpotong/i);
    expect(() => parseTlv("00020101")).toThrow(/terpotong|tidak sah/i);
    expect(() => parseTlv("010211000201")).toThrow(/urut/i);
    expect(() => parseTlv("000201000201")).toThrow(/lebih dari sekali|ganda/i);
    expect(() => parseTlv("0002\u000101")).toThrow(/tidak sah/i);
  });
});

describe("qris: validasi statis", () => {
  it("menerima QRIS statis sintetis yang sah", () => {
    const payload = syntheticStatic();
    expect(isStaticQris(payload)).toBe(true);
    expect(inspectQris(payload)).toMatchObject({ valid: true, kind: "static", amountRupiah: null });
    expect(readQrisAmount(payload)).toBeNull();
  });

  it("menolak CRC salah", () => {
    const payload = syntheticStatic();
    const tampered = `${payload.slice(0, -4)}0000`;
    expect(() => assertStaticQris(tampered)).toThrow(/CRC/i);
    expect(inspectQris(tampered)).toMatchObject({ valid: false, code: "CRC_MISMATCH" });
  });

  it("menolak QRIS dinamis (tag 01 = 12) sebagai input statis", () => {
    const dynamic = syntheticStatic(withAmount(syntheticEntries("12"), "15000"));
    expect(() => assertStaticQris(dynamic)).toThrow(/dinamis/i);
    expect(inspectQris(dynamic)).toMatchObject({ valid: true, kind: "dynamic", amountRupiah: 15000 });
  });

  it("menolak tag wajib yang hilang dan nilai mata uang/negara yang salah", () => {
    const withoutCity = syntheticEntries().filter(([tag]) => tag !== "60");
    expect(inspectQris(syntheticStatic(withoutCity))).toMatchObject({ valid: false, code: "MISSING_TAG" });

    const wrongCurrency = syntheticEntries().map(([tag, value]) =>
      tag === "53" ? ([tag, "840"] as [string, string]) : ([tag, value] as [string, string]),
    );
    expect(inspectQris(syntheticStatic(wrongCurrency))).toMatchObject({ valid: false, code: "BAD_CURRENCY" });

    const wrongCountry = syntheticEntries().map(([tag, value]) =>
      tag === "58" ? ([tag, "SG"] as [string, string]) : ([tag, value] as [string, string]),
    );
    expect(inspectQris(syntheticStatic(wrongCountry))).toMatchObject({ valid: false, code: "BAD_COUNTRY" });
  });

  it("menolak payload statis yang sudah membawa tag 54", () => {
    const payload = syntheticStatic(withAmount(syntheticEntries(), "15000"));
    expect(inspectQris(payload)).toMatchObject({ valid: false, code: "HAS_AMOUNT" });
  });

  it("menolak teks yang jelas bukan QRIS", () => {
    expect(inspectQris("https://contoh.invalid/bukan-qris")).toMatchObject({ valid: false });
    expect(isStaticQris("")).toBe(false);
  });
});

describe("qris: ubah statis menjadi dinamis", () => {
  it("mengubah tag 01 ke 12, menyisipkan tag 54 di posisi benar, dan menghitung ulang CRC", () => {
    const source = syntheticStatic();
    const dynamic = toDynamicQris(source, 15_123);
    const entries = parseTlv(dynamic);
    const tags = entries.map((entry) => Number(entry.tag));

    expect(entries.find((entry) => entry.tag === "01")?.value).toBe("12");
    expect(entries.find((entry) => entry.tag === "54")?.value).toBe("15123");
    expect(dynamic).toContain("540515123");

    const index53 = tags.indexOf(53);
    const index54 = tags.indexOf(54);
    const index58 = tags.indexOf(58);
    expect(index53).toBeGreaterThanOrEqual(0);
    expect(index54).toBe(index53 + 1);
    expect(index58).toBeGreaterThan(index54);
    expect([...tags].sort((a, b) => a - b)).toEqual(tags);

    expect(isCrcValid(dynamic)).toBe(true);
    expect(entries[entries.length - 1]?.tag).toBe("63");
    expect(dynamic.length).toBe(source.length + 4 + "15123".length);
  });

  it("hasilnya bisa di-parse ulang sebagai QRIS dinamis dengan nominal tepat", () => {
    const dynamic = toDynamicQris(syntheticStatic(), 150_101);
    expect(inspectQris(dynamic)).toMatchObject({ valid: true, kind: "dynamic", amountRupiah: 150101 });
    expect(readQrisAmount(dynamic)).toBe(150101);
    expect(() => assertStaticQris(dynamic)).toThrow(/dinamis/i);
  });

  it("mengganti tag 54 yang sudah ada tanpa menggandakannya", () => {
    const first = toDynamicQris(syntheticStatic(), 15_000);
    const second = setQrisAmount(first, 150_000);
    const amounts = parseTlv(second).filter((entry) => entry.tag === "54");
    expect(amounts).toEqual([{ tag: "54", value: "150000" }]);
    expect(isCrcValid(second)).toBe(true);
    expect(readQrisAmount(second)).toBe(150000);
    expect(second.length).toBe(first.length + 1);
  });

  it("menolak input dinamis pada toDynamicQris agar tidak dikonversi dua kali", () => {
    const dynamic = toDynamicQris(syntheticStatic(), 15_000);
    expect(() => toDynamicQris(dynamic, 20_000)).toThrow(/dinamis/i);
  });

  it("menolak nominal yang bukan rupiah bulat positif dalam batas", () => {
    const source = syntheticStatic();
    expect(() => toDynamicQris(source, 0)).toThrow(/Nominal/i);
    expect(() => toDynamicQris(source, -500)).toThrow(/Nominal/i);
    expect(() => toDynamicQris(source, 1.5)).toThrow(/bulat/i);
    expect(() => toDynamicQris(source, Number.NaN)).toThrow(/bulat/i);
    expect(() => toDynamicQris(source, 10_000_000)).toThrow(/antara/i);
  });

  it("tidak mengubah payload sumber (fungsi murni)", () => {
    const source = syntheticStatic();
    const snapshot = String(source);
    toDynamicQris(source, 15_000);
    expect(source).toBe(snapshot);
  });
});
