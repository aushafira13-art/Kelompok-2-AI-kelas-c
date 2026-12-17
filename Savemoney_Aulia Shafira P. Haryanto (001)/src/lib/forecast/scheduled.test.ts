import { describe, expect, it } from "vitest";
import { fromDateInputValue } from "@/lib/date";
import { detectScheduledExpenses, type HistoryRow } from "@/lib/forecast/scheduled";

const TODAY = fromDateInputValue("2026-11-15");
const names = new Map([
  ["kos", "Kos/Tempat tinggal"],
  ["pulsa", "Pulsa/Data"],
  ["makan", "Makan"],
]);

function row(date: string, amount: number, categoryId: string | null): HistoryRow {
  return { date: fromDateInputValue(date), amount, categoryId };
}

describe("detectScheduledExpenses", () => {
  it("mendeteksi tagihan bulanan dengan nominal dan tanggal mirip", () => {
    const rows = [
      row("2026-09-10", 900_000, "kos"),
      row("2026-10-11", 900_000, "kos"),
      row("2026-09-03", 50_000, "pulsa"),
      row("2026-10-03", 52_000, "pulsa"),
    ];

    const result = detectScheduledExpenses(rows, { categoryNames: names, today: TODAY });
    expect(result).toEqual([
      { categoryId: "pulsa", label: "Pulsa/Data", amount: 51_000, dayOfMonth: 3 },
      { categoryId: "kos", label: "Kos/Tempat tinggal", amount: 900_000, dayOfMonth: 11 },
    ]);
  });

  it("menandai tagihan yang sudah dibayar bulan ini", () => {
    const rows = [
      row("2026-09-10", 900_000, "kos"),
      row("2026-10-10", 900_000, "kos"),
      row("2026-11-10", 900_000, "kos"),
    ];

    expect(detectScheduledExpenses(rows, { categoryNames: names, today: TODAY })).toEqual([
      { categoryId: "kos", label: "Kos/Tempat tinggal", amount: 900_000, dayOfMonth: 10, paidThisMonth: true },
    ]);
  });

  it("mengabaikan kategori dengan lebih dari satu transaksi per bulan", () => {
    const rows = [
      row("2026-09-10", 900_000, "kos"),
      row("2026-09-20", 900_000, "kos"),
      row("2026-10-10", 900_000, "kos"),
    ];

    expect(detectScheduledExpenses(rows, { categoryNames: names, today: TODAY })).toEqual([]);
  });

  it("mengabaikan nominal yang naik turun jauh", () => {
    const rows = [
      row("2026-09-10", 300_000, "kos"),
      row("2026-10-10", 900_000, "kos"),
    ];

    expect(detectScheduledExpenses(rows, { categoryNames: names, today: TODAY })).toEqual([]);
  });

  it("mengabaikan tanggal yang bergeser terlalu jauh", () => {
    const rows = [
      row("2026-09-01", 900_000, "kos"),
      row("2026-10-20", 900_000, "kos"),
    ];

    expect(detectScheduledExpenses(rows, { categoryNames: names, today: TODAY })).toEqual([]);
  });

  it("butuh minimal dua bulan riwayat", () => {
    const rows = [row("2026-10-10", 900_000, "kos")];

    expect(detectScheduledExpenses(rows, { categoryNames: names, today: TODAY })).toEqual([]);
  });
});
