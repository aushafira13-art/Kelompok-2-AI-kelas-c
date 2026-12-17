import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESERVE_PERCENT,
  budgetCsvRows,
  clampPercent,
  computeBudgetTotals,
  minimumTicketPrice,
  roundUpTo,
  simulateParticipants,
  toCsv,
  type BudgetComponent,
} from "./calc";

const components: BudgetComponent[] = [
  { name: "Konsumsi", kind: "per_person", amount: 25_000 },
  { name: "Sewa aula", kind: "fixed", amount: 300_000 },
];

describe("computeBudgetTotals", () => {
  it("menghitung komponen per orang dan tetap untuk 100 peserta", () => {
    const totals = computeBudgetTotals({ participants: 100, reservePercent: 10, components });
    expect(totals.perPersonSum).toBe(25_000);
    expect(totals.fixedSum).toBe(300_000);
    expect(totals.subtotal).toBe(2_800_000);
    expect(totals.reserveAmount).toBe(280_000);
    expect(totals.total).toBe(3_080_000);
    expect(totals.perParticipant).toBe(30_800);
    expect(totals.ticketPrice).toBe(31_000);
  });

  it("peserta 0 hanya menghitung biaya tetap dan tidak membagi nol", () => {
    const totals = computeBudgetTotals({ participants: 0, reservePercent: 10, components });
    expect(totals.subtotal).toBe(300_000);
    expect(totals.reserveAmount).toBe(30_000);
    expect(totals.total).toBe(330_000);
    expect(totals.perParticipant).toBe(0);
    expect(totals.ticketPrice).toBe(0);
  });

  it("komponen kosong menghasilkan total 0", () => {
    const totals = computeBudgetTotals({ participants: 50, reservePercent: 10, components: [] });
    expect(totals.subtotal).toBe(0);
    expect(totals.reserveAmount).toBe(0);
    expect(totals.total).toBe(0);
    expect(totals.perParticipant).toBe(0);
    expect(totals.ticketPrice).toBe(0);
  });

  it("cadangan 0% tidak menambah biaya", () => {
    const totals = computeBudgetTotals({ participants: 50, reservePercent: 0, components });
    expect(totals.reserveAmount).toBe(0);
    expect(totals.total).toBe(totals.subtotal);
    expect(totals.total).toBe(1_550_000);
  });

  it("membulatkan rupiah ke bilangan bulat, termasuk cadangan", () => {
    const totals = computeBudgetTotals({
      participants: 3,
      reservePercent: 10,
      components: [{ name: "Air", kind: "per_person", amount: 1_234.6 }],
    });
    expect(totals.perPersonSum).toBe(1_235);
    expect(totals.subtotal).toBe(3_705);
    expect(totals.reserveAmount).toBe(371);
    expect(totals.total).toBe(4_076);
    expect(totals.perParticipant).toBe(1_359);
    expect(totals.ticketPrice).toBe(1_500);
  });

  it("menjepit persen cadangan ke 0..100 dan mengabaikan nilai aneh", () => {
    expect(clampPercent(-5)).toBe(0);
    expect(clampPercent(250)).toBe(100);
    expect(clampPercent(Number.NaN)).toBe(0);
    expect(clampPercent(12.4)).toBe(12);
  });

  it("memakai cadangan default 10%", () => {
    expect(DEFAULT_RESERVE_PERCENT).toBe(10);
  });
});

describe("minimumTicketPrice", () => {
  it("membulatkan ke atas per Rp500", () => {
    expect(roundUpTo(30_800)).toBe(31_000);
    expect(roundUpTo(31_000)).toBe(31_000);
    expect(minimumTicketPrice(1_000_000, 30)).toBe(33_500);
  });

  it("tidak bisa dihitung tanpa peserta", () => {
    expect(minimumTicketPrice(1_000_000, 0)).toBe(0);
  });
});

describe("simulateParticipants", () => {
  it("menghitung skenario 50/75/100 peserta dengan biaya tetap sekali bayar", () => {
    const rows = simulateParticipants(components, 0);
    expect(rows.map((row) => row.participants)).toEqual([50, 75, 100]);
    expect(rows.map((row) => row.total)).toEqual([1_550_000, 2_175_000, 2_800_000]);
    expect(rows[0].ticketPrice).toBe(31_000);
    expect(rows[2].perParticipant).toBe(28_000);
  });

  it("tetap menghitung cadangan di tiap skenario", () => {
    const rows = simulateParticipants([{ name: "Konsumsi", kind: "per_person", amount: 10_000 }], 10, [10]);
    expect(rows[0].subtotal).toBe(100_000);
    expect(rows[0].total).toBe(110_000);
    expect(rows[0].ticketPrice).toBe(11_000);
  });
});

describe("CSV", () => {
  it("menyusun baris komponen dan ringkasan", () => {
    const rows = budgetCsvRows({
      name: "Seminar Karier",
      eventType: "Seminar",
      participants: 100,
      reservePercent: 10,
      components,
    });
    expect(rows[0]).toEqual(["Komponen", "Jenis", "Nominal (Rp)", "Total (Rp)"]);
    expect(rows[1]).toEqual(["Konsumsi", "Per orang", "25000", "2500000"]);
    expect(rows[2]).toEqual(["Sewa aula", "Tetap", "300000", "300000"]);
    expect(rows).toContainEqual(["Total", "3080000"]);
    expect(rows.at(-1)?.[0]).toBe("Simulasi 100 peserta");
  });

  it("meng-escape koma dan tanda kutip", () => {
    expect(toCsv([["Sewa aula, lantai 2"], ['Nama "besar"']])).toBe(
      '"Sewa aula, lantai 2"\r\n"Nama ""besar"""',
    );
  });
});
