import { describe, expect, it } from "vitest";
import { fromDateInputValue } from "@/lib/date";
import {
  buildBalanceSeries,
  computeBurnPerDay,
  computeForecast,
  computeSpendStats,
  type DailySpend,
  type ForecastInput,
} from "@/lib/forecast/forecast";

const TODAY = fromDateInputValue("2026-11-15");

function day(dayOfMonth: number): Date {
  return fromDateInputValue(`2026-11-${String(dayOfMonth).padStart(2, "0")}`);
}

/** Pengeluaran datar setiap hari dari `fromDay` sampai 15 November. */
function flatSpend(amount: number, fromDay = 2, toDay = 15): DailySpend[] {
  const points: DailySpend[] = [];
  for (let d = fromDay; d <= toDay; d += 1) points.push({ date: day(d), amount });
  return points;
}

function input(overrides: Partial<ForecastInput> = {}): ForecastInput {
  const dailySpend = overrides.dailySpend ?? flatSpend(40_000);
  return {
    today: TODAY,
    monthlyIncome: 1_500_000,
    extraIncome: 0,
    monthSpent: 600_000,
    daysInMonth: 30,
    dailySpend,
    monthDailySpend: overrides.monthDailySpend ?? flatSpend(40_000),
    scheduled: [],
    budgets: [],
    ...overrides,
  };
}

describe("computeSpendStats", () => {
  it("memberi bobot lebih besar pada pengeluaran terbaru", () => {
    const points: DailySpend[] = [];
    for (let d = 1; d <= 13; d += 1) points.push({ date: day(d), amount: 100_000 });
    points.push({ date: day(14), amount: 20_000 });
    points.push({ date: day(15), amount: 20_000 });

    const stats = computeSpendStats(points, TODAY);
    expect(stats.average).toBeGreaterThan(20_000);
    expect(stats.average).toBeLessThan(80_000);
    expect(stats.daysCovered).toBe(15);
  });

  it("menghitung tren positif saat pengeluaran naik", () => {
    const points: DailySpend[] = [];
    for (let d = 6; d <= 15; d += 1) points.push({ date: day(d), amount: (d - 5) * 10_000 });

    const stats = computeSpendStats(points, TODAY);
    expect(stats.trend).toBeGreaterThan(0);
    expect(computeBurnPerDay(stats)).toBeGreaterThan(stats.average);
  });

  it("membatasi tren ekstrem agar proyeksi tidak liar", () => {
    const points: DailySpend[] = [];
    for (let d = 6; d <= 14; d += 1) points.push({ date: day(d), amount: 10_000 });
    points.push({ date: day(15), amount: 5_000_000 });

    const stats = computeSpendStats(points, TODAY);
    const burn = computeBurnPerDay(stats);
    expect(burn).toBeLessThanOrEqual(Math.round(stats.average * 1.3) + 1);
  });

  it("mengembalikan nol bila belum ada data", () => {
    expect(computeSpendStats([], TODAY)).toEqual({
      average: 0,
      trend: 0,
      daysCovered: 0,
      transactionCount: 0,
      series: [],
    });
  });
});

describe("computeForecast", () => {
  it("menghitung tanggal habis, rentang, dan batas aman harian", () => {
    const forecast = computeForecast(input({ monthSpent: 1_400_000 }));

    expect(forecast.remaining).toBe(100_000);
    expect(forecast.burnPerDay).toBe(40_000);
    expect(forecast.runOutDay).toBe(17);
    expect(forecast.earliestDay).toBe(16);
    expect(forecast.latestDay).toBe(18);
    expect(forecast.daysShort).toBe(13);
    expect(forecast.safePerDay).toBe(6_250);
    expect(forecast.level).toBe("red");
  });

  it("menandai kuning bila habis dalam 5 hari terakhir bulan", () => {
    const forecast = computeForecast(input({ monthSpent: 1_000_000 }));

    expect(forecast.runOutDay).toBe(27);
    expect(forecast.daysShort).toBe(3);
    expect(forecast.level).toBe("yellow");
  });

  it("menandai aman bila cukup sampai akhir bulan", () => {
    const forecast = computeForecast(input());

    expect(forecast.runOutDay).toBeNull();
    expect(forecast.earliestDay).toBeNull();
    expect(forecast.latestDay).toBeNull();
    expect(forecast.level).toBe("safe");
    expect(forecast.daysShort).toBe(0);
  });

  it("menghitung tagihan rutin pada tanggalnya, bukan dirata-ratakan", () => {
    const forecast = computeForecast(
      input({
        monthSpent: 900_000,
        scheduled: [{ label: "Kos", amount: 300_000, dayOfMonth: 20, categoryId: "kos" }],
      }),
    );

    // Sisa 600rb; 40rb/hari sampai tanggal 19 = 200rb, lalu 300rb kos.
    expect(forecast.scheduledRemaining).toBe(300_000);
    expect(forecast.runOutDay).toBe(22);
    expect(forecast.safePerDay).toBe(18_750);
  });

  it("menambahkan pemasukan tambahan ke sisa uang", () => {
    const base = computeForecast(input({ monthSpent: 1_000_000 }));
    const extra = computeForecast(input({ monthSpent: 1_000_000, extraIncome: 200_000 }));

    expect(extra.remaining).toBe(base.remaining + 200_000);
    expect(extra.runOutDay ?? 31).toBeGreaterThan(base.runOutDay ?? 31);
  });

  it("menangani uang saku yang belum diisi", () => {
    const forecast = computeForecast(input({ monthlyIncome: 0, monthSpent: 0, dailySpend: [] }));

    expect(forecast.state).toBe("no_income");
    expect(forecast.remaining).toBe(0);
    expect(forecast.safePerDay).toBe(0);
  });

  it("menangani belum ada pengeluaran", () => {
    const forecast = computeForecast(
      input({ dailySpend: [], monthDailySpend: [], monthSpent: 0 }),
    );

    expect(forecast.state).toBe("no_data");
    expect(forecast.level).toBe("safe");
    expect(forecast.runOutDay).toBeNull();
    expect(forecast.safePerDay).toBe(93_750);
  });

  it("menandai data kurang dari 3 hari tetapi tetap memberi proyeksi", () => {
    const forecast = computeForecast(
      input({ dailySpend: [{ date: day(15), amount: 50_000 }], monthSpent: 50_000 }),
    );

    expect(forecast.state).toBe("early_days");
    expect(forecast.confidence).toBe("low");
    expect(forecast.burnPerDay).toBe(50_000);
  });

  it("menaikkan tingkat kepercayaan saat data cukup banyak", () => {
    const points: DailySpend[] = [];
    for (let d = 1; d <= 15; d += 1) {
      points.push({ date: day(d), amount: 20_000 });
      points.push({ date: day(d), amount: 5_000 });
    }
    const forecast = computeForecast(
      input({ dailySpend: points, monthDailySpend: points, monthSpent: 375_000 }),
    );

    expect(forecast.daysCovered).toBe(15);
    expect(forecast.transactionCount).toBe(30);
    expect(forecast.confidence).toBe("high");
  });

  it("menandai merah saat anggaran kategori sudah terlampaui", () => {
    const forecast = computeForecast(
      input({
        budgets: [{ categoryId: "makan", name: "Makan", icon: "🍜", amount: 500_000, spent: 520_000 }],
      }),
    );

    expect(forecast.budgetOver).toBe(true);
    expect(forecast.level).toBe("red");
  });

  it("menghitung ulang sisa hari saat ini adalah hari terakhir bulan", () => {
    const forecast = computeForecast(
      input({
        today: fromDateInputValue("2026-11-30"),
        monthSpent: 1_460_000,
        dailySpend: flatSpend(50_000, 2, 30),
        monthDailySpend: flatSpend(48_333, 2, 30),
      }),
    );

    expect(forecast.remainingDays).toBe(1);
    expect(forecast.runOutDay).toBe(30);
    expect(forecast.level).toBe("yellow");
  });
});

describe("buildBalanceSeries", () => {
  it("menyambung saldo aktual dengan proyeksi sampai akhir bulan", () => {
    const data = input({ monthSpent: 600_000 });
    const forecast = computeForecast(data);
    const series = buildBalanceSeries(data, forecast);

    expect(series).toHaveLength(30);
    expect(series[0].day).toBe(1);
    expect(series[14].actual).toBe(940_000);
    expect(series[14].projected).toBe(940_000);
    expect(series[15].actual).toBeNull();
    expect(series[15].projected).toBe(900_000);
    expect(series[29].projected).toBe(940_000 - 40_000 * 15);
  });
});
