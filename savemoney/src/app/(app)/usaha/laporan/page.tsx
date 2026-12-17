import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings, getReportData } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { dailyRevenue } from "@/lib/business/range";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { RevenueChart } from "@/components/business/revenue-chart";

export const metadata: Metadata = { title: "Laporan" };

const PERIODS = [
  { value: "day", label: "Hari ini" },
  { value: "week", label: "Minggu ini" },
  { value: "month", label: "Bulan ini" },
] as const;

type Period = (typeof PERIODS)[number]["value"];

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const raw = Array.isArray(params.periode) ? params.periode[0] : params.periode;
  const period: Period = PERIODS.some((item) => item.value === raw) ? (raw as Period) : "day";
  const pro = await isPro(user);
  if (period !== "day" && !pro) redirect(`/langganan?fitur=${PRO_FEATURES.weeklyMonthlyReport}`);

  const [data, settings] = await Promise.all([getReportData(user.id, period), getBusinessSettings(user.id)]);
  const template = getTemplate(settings.businessType);
  const { summary, topProducts, topCustomers, sales, expenses, range } = data;
  const chart = dailyRevenue(sales, range);

  const byCategory = new Map<string, number>();
  for (const expense of expenses) {
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? 0) + expense.amount);
  }
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Laporan</h1>
        <p className="mt-0.5 text-xs text-muted">
          {range.label} · {formatDateID(range.start, { day: "numeric", month: "short" })} –{" "}
          {formatDateID(range.end, { day: "numeric", month: "short" })}
        </p>
      </header>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {PERIODS.map((item) => {
          const locked = item.value !== "day" && !pro;
          return (
            <Link
              key={item.value}
              href={locked ? `/langganan?fitur=${PRO_FEATURES.weeklyMonthlyReport}` : `/usaha/laporan?periode=${item.value}`}
              className={
                item.value === period
                  ? "flex h-9 shrink-0 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-semibold text-surface"
                  : "flex h-9 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-muted"
              }
            >
              {item.label}
              {locked ? <span className="text-[10px] font-bold">PRO</span> : null}
            </Link>
          );
        })}
      </div>

      <section className="card p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-xs text-muted">Omzet</p>
          <Badge tone={summary.labaBersih >= 0 ? "success" : "danger"}>
            Laba bersih {formatRupiah(summary.labaBersih)}
          </Badge>
        </div>
        <p className="money mt-1 text-2xl font-extrabold text-ink">{formatRupiah(summary.omzet)}</p>
        <p className="mt-0.5 text-[11px] text-muted">
          {summary.transaksi} transaksi · rata-rata {formatRupiah(summary.rataRata)}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-surface-2 px-3 py-2">
            <dt className="text-[11px] text-muted">HPP</dt>
            <dd className="money font-semibold text-ink">{formatRupiah(summary.hpp)}</dd>
          </div>
          <div className="rounded-lg bg-surface-2 px-3 py-2">
            <dt className="text-[11px] text-muted">Laba kotor</dt>
            <dd className="money font-semibold text-ink">{formatRupiah(summary.labaKotor)}</dd>
          </div>
          <div className="rounded-lg bg-surface-2 px-3 py-2">
            <dt className="text-[11px] text-muted">Biaya</dt>
            <dd className="money font-semibold text-ink">{formatRupiah(summary.biaya)}</dd>
          </div>
          <div className="rounded-lg bg-surface-2 px-3 py-2">
            <dt className="text-[11px] text-muted">Uang tunai masuk</dt>
            <dd className="money font-semibold text-ink">{formatRupiah(summary.tunaiMasuk)}</dd>
          </div>
        </dl>
        {summary.piutang > 0 ? (
          <p className="mt-2 text-[11px] text-danger">
            Belum tertagih {formatRupiah(summary.piutang)}. Lihat di halaman Pelanggan.
          </p>
        ) : null}
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Omzet harian</h2>
        <div className="mt-2">
          <RevenueChart data={chart} />
        </div>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">{template.itemNoun} terlaris</h2>
        {topProducts.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Belum ada penjualan pada rentang ini.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {topProducts.map((product) => (
              <li key={product.name} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate text-ink">{product.name}</p>
                  <p className="text-[11px] text-muted">
                    {product.qty} terjual · laba {formatRupiah(product.laba)}
                  </p>
                </div>
                <p className="money shrink-0 font-semibold text-ink">{formatRupiah(product.omzet)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {template.features.kasbon ? (
        <section className="card p-4">
          <h2 className="text-sm font-semibold text-ink">Pelanggan teratas</h2>
          {topCustomers.length === 0 ? (
            <p className="mt-2 text-xs text-muted">Belum ada transaksi bernama pelanggan.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {topCustomers.map((customer) => (
                <li key={customer.name} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate text-ink">{customer.name}</p>
                    <p className="text-[11px] text-muted">
                      {customer.transaksi} transaksi
                      {customer.piutang > 0 ? ` · kasbon ${formatRupiah(customer.piutang)}` : ""}
                    </p>
                  </div>
                  <p className="money shrink-0 font-semibold text-ink">{formatRupiah(customer.total)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Pengeluaran</h2>
        {categories.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Belum ada pengeluaran dicatat.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {categories.map(([category, amount]) => (
              <li key={category} className="flex items-center justify-between text-xs">
                <span className="text-muted">{category}</span>
                <span className="money font-semibold text-ink">{formatRupiah(amount)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/usaha/lainnya"
          className="mt-3 inline-flex text-[11px] font-semibold text-brand-strong dark:text-brand"
        >
          Catat pengeluaran di menu Lainnya
        </Link>
      </section>
    </div>
  );
}
