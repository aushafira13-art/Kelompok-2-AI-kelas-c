/**
 * Kalimat prediksi & saran berbasis aturan.
 * Dipakai sebagai fallback saat AI belum aktif, dan sebagai dasar saran angka
 * yang dikirim ke AI (AI hanya menulis ulang, tidak menghitung).
 */

import { addDays, formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import type { BudgetProgress, Forecast } from "@/lib/forecast/forecast";

export type ForecastCopy = {
  headline: string;
  detail: string;
  suggestion: string;
};

export type BudgetStatus = "ok" | "near" | "over";

/** Ambang "mendekati batas" untuk anggaran kategori. */
export const BUDGET_NEAR_RATIO = 0.8;

export function budgetStatus(budget: BudgetProgress): BudgetStatus {
  if (budget.amount <= 0) return "ok";
  if (budget.spent > budget.amount) return "over";
  if (budget.spent / budget.amount >= BUDGET_NEAR_RATIO) return "near";
  return "ok";
}

function roundUpTo(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

function dateForDay(forecast: Forecast, day: number, today: Date): string {
  const target = addDays(today, day - forecast.todayDay);
  return formatDateID(target, { day: "numeric", month: "long" });
}

/** Saran angka yang dihitung di kode, bukan oleh model. */
export function requiredDailyCut(forecast: Forecast): number {
  const gap = forecast.burnPerDay - forecast.safePerDay;
  return gap > 0 ? roundUpTo(gap, 500) : 0;
}

export function topOverBudget(forecast: Forecast): BudgetProgress | null {
  const over = forecast.budgets.filter((budget) => budget.amount > 0 && budget.spent > budget.amount);
  if (over.length === 0) return null;
  return over.sort((a, b) => b.spent - b.amount - (a.spent - a.amount))[0];
}

export function forecastCopy(forecast: Forecast, today: Date = new Date()): ForecastCopy {
  if (forecast.state === "no_income") {
    return {
      headline: "Uang saku belum diisi",
      detail: "Isi uang saku bulanan dulu supaya prediksi dan batas aman harian bisa dihitung.",
      suggestion: "Buka Pengaturan, isi nominal uang saku, lalu kembali ke beranda.",
    };
  }

  if (forecast.state === "no_data") {
    return {
      headline: "Belum ada pengeluaran bulan ini",
      detail:
        forecast.monthlyIncome > 0
          ? `Uang saku ${formatRupiah(forecast.monthlyIncome)} masih utuh. Prediksi muncul setelah beberapa hari pencatatan.`
          : "Catat pengeluaran beberapa hari lagi supaya polanya terbaca.",
      suggestion: `Sementara itu, jaga pengeluaran di bawah ${formatRupiah(forecast.safePerDay)}/hari.`,
    };
  }

  const runOutText =
    forecast.runOutDay === null
      ? null
      : dateForDay(forecast, forecast.runOutDay, today);

  const budgetLine = (() => {
    const top = topOverBudget(forecast);
    if (!top) return "";
    const over = top.spent - top.amount;
    return ` Anggaran ${top.name} sudah lewat ${formatRupiah(over)}.`;
  })();

  if (forecast.remaining <= 0) {
    return {
      headline: "Uang saku bulan ini sudah habis",
      detail: `Pengeluaran ${formatRupiah(forecast.spentThisMonth)} sudah melewati uang saku ${formatRupiah(
        forecast.monthlyIncome + forecast.extraIncome,
      )}.${budgetLine}`,
      suggestion:
        "Untuk sisa bulan ini, prioritaskan makan, transport, dan kebutuhan kuliah. Pengeluaran kecil bisa ditunda dulu.",
    };
  }

  if (forecast.runOutDay === null) {
    const endBalance = Math.max(
      0,
      forecast.remaining - forecast.burnPerDay * (forecast.remainingDays - 1) - forecast.scheduledRemaining,
    );
    return {
      headline: "Dengan pola sekarang, uang sakumu cukup sampai akhir bulan",
      detail: `Perkiraan sisa di akhir bulan ${formatRupiah(endBalance)} dari ${formatRupiah(
        forecast.remaining,
      )} yang ada sekarang.${budgetLine}`,
      suggestion: `Batas aman ${formatRupiah(forecast.safePerDay)}/hari. Pertahankan pola ini.`,
    };
  }

  const cut = requiredDailyCut(forecast);
  const daysShortText =
    forecast.daysShort > 0 ? ` Artinya sekitar ${forecast.daysShort} hari tanpa uang sebelum akhir bulan.` : "";

  if (forecast.level === "red") {
    return {
      headline: `Dengan pola sekarang, uang sakumu habis tanggal ${runOutText}`,
      detail: `Sisa ${formatRupiah(forecast.remaining)} untuk ${forecast.remainingDays} hari, sedangkan pola belanjamu ${formatRupiah(
        forecast.burnPerDay,
      )}/hari.${daysShortText}${budgetLine}`,
      suggestion:
        cut > 0
          ? `Kurangi pengeluaran sekitar ${formatRupiah(cut)}/hari agar cukup sampai tanggal ${forecast.daysInMonth}. Mulai dari jajan dan pesan-antar.`
          : `Tekan pengeluaran sampai di bawah ${formatRupiah(forecast.safePerDay)}/hari agar cukup sampai akhir bulan.`,
    };
  }

  return {
    headline: `Dengan pola sekarang, uang sakumu habis tanggal ${runOutText}`,
    detail: `Masih ada ${formatRupiah(forecast.remaining)} untuk ${forecast.remainingDays} hari. Proyeksi meleset sedikit saja bisa membuat akhir bulan terasa berat.${budgetLine}`,
    suggestion: `Jaga pengeluaran di bawah ${formatRupiah(
      forecast.safePerDay,
    )}/hari sampai tanggal ${forecast.daysInMonth} supaya tidak habis sebelum akhir bulan.`,
  };
}
