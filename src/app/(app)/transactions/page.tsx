import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Pencil, Receipt, SearchX } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getCategories, listTransactions } from "@/lib/queries/transactions";
import {
  buildFilterQuery,
  hasActiveFilters,
  parseTransactionFilters,
  TRANSACTION_PAGE_SIZE,
} from "@/lib/transactions/filters";
import { formatDateID, formatTimeID, toDateInputValue } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/transactions/filter-bar";
import { DeleteTransactionButton } from "@/components/transactions/delete-transaction-button";

export const metadata: Metadata = { title: "Transaksi" };

const statusCopy: Record<string, string> = {
  created: "Transaksi tersimpan.",
  updated: "Perubahan tersimpan.",
};

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const filters = parseTransactionFilters(params);

  const [result, categories] = await Promise.all([
    listTransactions(user.id, filters),
    getCategories(user.id),
  ]);

  const status = typeof params.status === "string" ? statusCopy[params.status] : undefined;
  const active = hasActiveFilters(filters);

  const groups = new Map<string, typeof result.items>();
  for (const item of result.items) {
    const key = toDateInputValue(item.date);
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }

  const from = result.total === 0 ? 0 : (result.page - 1) * TRANSACTION_PAGE_SIZE + 1;
  const to = Math.min(result.page * TRANSACTION_PAGE_SIZE, result.total);

  return (
    <div className="space-y-3">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Transaksi</h1>
          <p className="mt-0.5 text-sm text-muted">
            {result.total} catatan
            {active ? " cocok dengan filter" : " tercatat"} ·{" "}
            <span className="money font-semibold text-ink">{formatRupiah(result.totalAmount)}</span>
          </p>
        </div>
        <Link href="/transactions/new" className={buttonClasses({ size: "sm" })}>
          Catat
        </Link>
      </header>

      {status ? (
        <p
          role="status"
          className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-sm font-medium text-brand-strong dark:text-brand"
        >
          {status}
        </p>
      ) : null}

      <FilterBar filters={filters} categories={categories} />

      {result.items.length === 0 ? (
        active ? (
          <EmptyState
            icon={<SearchX className="h-5 w-5" aria-hidden="true" />}
            title="Tidak ada yang cocok"
            description="Coba kata kunci lain atau longgarkan filter tanggal."
            action={
              <Link href="/transactions" className={buttonClasses({ variant: "outline", size: "sm" })}>
                Reset filter
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
            title="Belum ada transaksi"
            description="Mulai dari yang paling sering: “bakso 15rb”. Nominal dan kategori terisi otomatis."
            action={
              <Link href="/transactions/new" className={buttonClasses({ size: "sm" })}>
                Catat pengeluaran
              </Link>
            }
          />
        )
      ) : (
        <div className="space-y-3">
          {[...groups.entries()].map(([dateKey, items]) => {
            const dayTotal = items.reduce((sum, item) => sum + item.amount, 0);
            return (
              <section key={dateKey}>
                <div className="mb-1 flex items-baseline justify-between px-1">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {formatDateID(items[0].date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </h2>
                  <span className="money text-[11px] font-medium text-muted">
                    {formatRupiah(dayTotal)}
                  </span>
                </div>

                <ul className="card divide-y divide-line p-0">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                        style={{ backgroundColor: `${item.categoryColor}1a` }}
                      >
                        {item.categoryIcon}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {item.merchant ?? item.note ?? item.categoryName}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {item.categoryName} · {formatTimeID(item.date)}
                          {item.type === "business" ? " · Usaha" : ""}
                          {item.source !== "manual" ? ` · ${item.source}` : ""}
                        </p>
                      </div>

                      <span className="money shrink-0 text-sm font-bold text-ink">
                        {formatRupiah(item.amount)}
                      </span>

                      <div className="flex shrink-0 items-center">
                        <Link
                          href={`/transactions/${item.id}/edit`}
                          aria-label={`Ubah ${item.merchant ?? item.categoryName}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <DeleteTransactionButton
                          id={item.id}
                          label={item.merchant ?? item.categoryName}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          {result.pageCount > 1 ? (
            <nav className="flex items-center justify-between gap-2 pt-1" aria-label="Paginasi">
              <span className="text-[11px] text-muted">
                {from}–{to} dari {result.total}
              </span>
              <div className="flex items-center gap-1.5">
                {result.page > 1 ? (
                  <Link
                    href={`/transactions?${buildFilterQuery(filters, { page: result.page - 1 })}`}
                    className={buttonClasses({ variant: "outline", size: "sm" })}
                    rel="prev"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Sebelumnya
                  </Link>
                ) : null}
                <Badge tone="neutral">
                  {result.page} / {result.pageCount}
                </Badge>
                {result.page < result.pageCount ? (
                  <Link
                    href={`/transactions?${buildFilterQuery(filters, { page: result.page + 1 })}`}
                    className={buttonClasses({ variant: "outline", size: "sm" })}
                    rel="next"
                  >
                    Berikutnya
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}
