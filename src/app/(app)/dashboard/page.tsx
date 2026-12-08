import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Receipt,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getDashboardSummary, getRecentTransactions } from "@/lib/queries/dashboard";
import { getDashboardForecast } from "@/lib/queries/forecast";
import { getSmallExpensesSummary } from "@/lib/queries/transactions";
import { getAiConfig } from "@/lib/ai/client";
import { formatDateID, formatDayNameID, greetingID } from "@/lib/date";
import { formatRupiah, formatRupiahShort } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { QuickExpenseButtons } from "@/components/transactions/quick-expense-buttons";
import { ForecastCard } from "@/components/dashboard/forecast-card";
import { BalanceChart } from "@/components/dashboard/balance-chart";
import { BudgetProgressList } from "@/components/dashboard/budget-progress";

export const metadata: Metadata = {
  title: "Beranda",
};

const stateCopy = {
  empty: { label: "Mulai mencatat", tone: "neutral" as const },
  safe: { label: "Aman", tone: "success" as const },
  tight: { label: "Hati-hati", tone: "warning" as const },
  over: { label: "Lewat batas", tone: "danger" as const },
};

export default async function DashboardPage() {
  const user = await requireOnboardedUser();
  const [summary, recent, small, forecastData] = await Promise.all([
    getDashboardSummary(user),
    getRecentTransactions(user.id, 5),
    getSmallExpensesSummary(user.id),
    getDashboardForecast(user),
  ]);
  const ai = getAiConfig();
  const now = new Date();
  const badge = stateCopy[summary.state];
  const progress = Math.min(100, Math.round(summary.usedRatio * 100));

  return (
    <div className="space-y-4">
      <header className="animate-rise">
        <p className="text-sm text-muted">
          {greetingID(now)}, {user.name.split(" ")[0]} · {formatDayNameID(now)},{" "}
          {formatDateID(now)}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Ringkasan bulan ini</h1>
      </header>

      <section className="card animate-rise overflow-hidden p-0">
        <div className="bg-gradient-to-br from-brand-strong via-brand to-emerald-400 p-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/85">
                <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                Sisa uang bulan ini
              </p>
              <p className="money mt-1 text-[2rem] font-extrabold leading-tight">
                {formatRupiah(Math.max(summary.remaining, 0))}
              </p>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
              {badge.label}
            </span>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-white transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-white/85">
            <span className="money">Terpakai {formatRupiah(summary.spentThisMonth)}</span>
            <span className="money">Uang saku {formatRupiah(summary.monthlyIncome)}</span>
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-line">
          <div className="px-3 py-3.5">
            <p className="text-[11px] text-muted">Batas aman/hari</p>
            <p className="money mt-0.5 text-sm font-bold text-ink">
              {formatRupiahShort(forecastData.forecast.safePerDay)}
            </p>
          </div>
          <div className="px-3 py-3.5">
            <p className="text-[11px] text-muted">Sisa hari</p>
            <p className="mt-0.5 text-sm font-bold text-ink">{summary.daysLeft} hari</p>
          </div>
          <div className="px-3 py-3.5">
            <p className="text-[11px] text-muted">Hari ini</p>
            <p className="money mt-0.5 text-sm font-bold text-ink">
              {formatRupiahShort(summary.spentToday)}
            </p>
          </div>
        </div>
      </section>

      <ForecastCard data={forecastData} />

      <section className="card animate-rise p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Proyeksi saldo</h2>
          <Badge tone="neutral">sampai akhir bulan</Badge>
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
          Garis putus-putus memakai pola belanja {formatRupiah(forecastData.forecast.burnPerDay)}/hari.
        </p>
        <div className="mt-2">
          <BalanceChart
            series={forecastData.series}
            todayDay={forecastData.forecast.todayDay}
            runOutDay={forecastData.forecast.runOutDay}
          />
        </div>
      </section>

      <section className="card animate-rise p-4">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
          Rata-rata pengeluaran
        </p>
        <p className="money mt-1 text-lg font-bold text-ink">
          {formatRupiah(summary.averagePerDay)}
          <span className="text-xs font-medium text-muted">/hari</span>
        </p>
        <p className="mt-1 text-[11px] text-muted">
          Dari {summary.elapsedDays} hari berjalan · {summary.transactionCount} transaksi
        </p>
      </section>

      <BudgetProgressList budgets={forecastData.budgets} />

      <section className="card animate-rise p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted">Pengeluaran kecil bulan ini</p>
            <p className="money mt-1 text-lg font-bold text-ink">{formatRupiah(small.total)}</p>
            <p className="mt-0.5 text-[11px] text-muted">
              {small.count} transaksi di bawah {formatRupiah(small.max)}
            </p>
          </div>
          <Badge tone="neutral">Sekali ketuk</Badge>
        </div>
        <div className="mt-3">
          <QuickExpenseButtons />
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Jajan, parkir, gorengan — catat langsung tanpa membuka form. Bisa diubah nanti di daftar
          transaksi.
        </p>
      </section>

      <section className="animate-rise">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Transaksi terakhir</h2>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Lihat semua
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
            title="Belum ada catatan"
            description="Catat pengeluaran pertamamu lewat tombol + di kanan bawah. Cukup ketik “bakso 15rb”."
            action={
              <Link href="/transactions/new" className={buttonClasses({ size: "sm" })}>
                Catat sekarang
              </Link>
            }
          />
        ) : (
          <ul className="card divide-y divide-line p-0">
            {recent.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-base"
                >
                  {item.categoryIcon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {item.merchant ?? item.note ?? item.categoryName}
                  </p>
                  <p className="text-[11px] text-muted">
                    {item.categoryName} · {formatDateID(item.date, { day: "numeric", month: "short" })}
                  </p>
                </div>
                <span className="money text-sm font-bold text-ink">
                  {formatRupiah(item.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card animate-rise flex items-start gap-3 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong dark:text-brand">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-ink">Asisten AI</p>
            <Badge tone={ai.configured ? "brand" : "neutral"}>
              {ai.configured ? "Aktif" : "Mode lokal"}
            </Badge>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {ai.configured
              ? "Kategorisasi otomatis, OCR struk, dan chatbot akan memakai Sumopod."
              : "Tanpa API key, pencatatan tetap jalan dengan parser lokal dan aturan kata kunci."}
          </p>
          <Link
            href="/pengaturan"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Cek status layanan
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
