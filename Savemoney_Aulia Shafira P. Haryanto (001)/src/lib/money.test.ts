import { describe, expect, it } from "vitest";
import { parseAmountFromText, parseIndonesianAmount, wordsToNumber } from "./money";

describe("parseAmountFromText — format angka & satuan", () => {
  it.each([
    ["15rb", 15_000],
    ["15 k", 15_000],
    ["15k", 15_000],
    ["2,5jt", 2_500_000],
    ["2.5 juta", 2_500_000],
    ["20.000", 20_000],
    ["Rp 1.250.000", 1_250_000],
    ["parkir 2.000", 2_000],
    ["gaji 1,5jt", 1_500_000],
    ["bayar 1.250.000,50", 1_250_001],
  ])("membaca %s sebagai %i", (text, expected) => {
    expect(parseIndonesianAmount(text)).toBe(expected);
  });

  it("mengembalikan raw yang bisa ditampilkan", () => {
    expect(parseAmountFromText("bakso 15rb")).toMatchObject({
      amount: 15_000,
      raw: "15rb",
    });
  });
});

describe("parseAmountFromText — kata angka", () => {
  it.each([
    ["dua puluh ribu", 20_000],
    ["seratus lima puluh ribu", 150_000],
    ["lima belas ribu", 15_000],
    ["seribu", 1_000],
    ["tiga juta lima ratus ribu", 3_500_000],
  ])("membaca %s sebagai %i", (text, expected) => {
    expect(parseIndonesianAmount(text)).toBe(expected);
  });
});

describe("parseAmountFromText — penjagaan", () => {
  it("mengembalikan null bila tidak ada nominal", () => {
    expect(parseAmountFromText("makan siang di kantin")).toBeNull();
  });

  it("mengabaikan nominal nol", () => {
    expect(parseAmountFromText("parkir 0")).toBeNull();
  });

  it("mengabaikan teks kosong", () => {
    expect(parseAmountFromText("")).toBeNull();
  });

  it("tidak salah membaca jumlah orang sebagai nominal", () => {
    expect(parseAmountFromText("makan 2 orang")).toBeNull();
  });
});

describe("wordsToNumber", () => {
  it("mengembalikan null untuk kata bukan angka", () => {
    expect(wordsToNumber(["bakso"])).toBeNull();
  });
});
