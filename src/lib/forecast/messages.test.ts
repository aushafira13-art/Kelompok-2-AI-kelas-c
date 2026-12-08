import { describe, expect, it } from "vitest";
import { fromDateInputValue } from "@/lib/date";
import { computeForecast, type ForecastInput } from "@/lib/forecast/forecast";
import { budgetStatus, forecastCopy, requiredDailyCut } from "@/lib/forecast/messages";

const TODAY = fromDateInputValue("2026-11-15");

function input(overrides: Partial<ForecastInput> = {}): ForecastInput {
  const points = [];
  for (let d = 2; d <= 15; d += 1) {
    points.push({ date: fromDateInputValue(`2026-11-${String(d).padStart(2, "0")}`), amount: 40_000 });
  }
  return {
    today: TODAY,
    monthlyIncome: 1_500_000,
    extraIncome: 0,
    monthSpent: 600_000,
    daysInMonth: 30,
    dailySpend: points,
    monthDailySpend: points,
    scheduled: [],
    budgets: [],
    ...overrides,
  };
}

describe("forecastCopy", () => {
  it("menyebut tanggal habis dan saran pemotongan saat merah", () => {
    const forecast = computeForecast(input({ monthSpent: 1_400_000 }));
    const copy = forecastCopy(forecast, TODAY);

    expect(copy.headline).toContain("habis tanggal 17 November");
    expect(copy.detail).toContain("13 hari tanpa uang");
    expect(copy.suggestion).toContain("Kurangi pengeluaran sekitar Rp 34.000/hari");
    expect(copy.suggestion).toContain("tanggal 30");
  });

  it("memberi saran batas aman saat kuning", () => {
    const forecast = computeForecast(input({ monthSpent: 1_000_000 }));
    const copy = forecastCopy(forecast, TODAY);

    expect(forecast.level).toBe("yellow");
    expect(copy.headline).toContain("habis tanggal 27 November");
    expect(copy.suggestion).toContain("Jaga pengeluaran di bawah");
  });

  it("menenangkan saat aman", () => {
    const copy = forecastCopy(computeForecast(input()), TODAY);

    expect(copy.headline).toContain("cukup sampai akhir bulan");
    expect(copy.suggestion).toContain("Batas aman");
  });

  it("menyebut anggaran yang lewat", () => {
    const forecast = computeForecast(
      input({
        budgets: [{ categoryId: "makan", name: "Makan", icon: "🍜", amount: 500_000, spent: 560_000 }],
      }),
    );
    const copy = forecastCopy(forecast, TODAY);

    expect(forecast.level).toBe("red");
    expect(copy.detail).toContain("Anggaran Makan sudah lewat Rp 60.000");
  });

  it("mengarahkan ke pengaturan saat uang saku kosong", () => {
    const copy = forecastCopy(
      computeForecast(input({ monthlyIncome: 0, monthSpent: 0, dailySpend: [], monthDailySpend: [] })),
      TODAY,
    );

    expect(copy.headline).toBe("Uang saku belum diisi");
    expect(copy.suggestion).toContain("Pengaturan");
  });

  it("menjelaskan saat belum ada pengeluaran", () => {
    const copy = forecastCopy(
      computeForecast(input({ monthSpent: 0, dailySpend: [], monthDailySpend: [] })),
      TODAY,
    );

    expect(copy.headline).toBe("Belum ada pengeluaran bulan ini");
    expect(copy.detail).toContain("masih utuh");
  });

  it("tidak menyarankan angka negatif saat uang sudah habis", () => {
    const forecast = computeForecast(input({ monthSpent: 1_600_000 }));

    expect(forecast.remaining).toBeLessThan(0);
    expect(requiredDailyCut(forecast)).toBeGreaterThanOrEqual(0);
    expect(forecastCopy(forecast, TODAY).headline).toContain("sudah habis");
  });
});

describe("budgetStatus", () => {
  const base = { categoryId: "makan", name: "Makan", icon: "🍜" };

  it("aman di bawah 80%", () => {
    expect(budgetStatus({ ...base, amount: 100_000, spent: 79_000 })).toBe("ok");
  });

  it("mendekati batas mulai 80%", () => {
    expect(budgetStatus({ ...base, amount: 100_000, spent: 80_000 })).toBe("near");
  });

  it("lewat batas saat pengeluaran melebihi anggaran", () => {
    expect(budgetStatus({ ...base, amount: 100_000, spent: 100_001 })).toBe("over");
  });
});
