"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import type { CategoryOption } from "@/lib/queries/transactions";
import type { TransactionFilters } from "@/lib/transactions/filters";
import { cn } from "@/lib/utils";

const selectClass =
  "h-10 rounded-xl border border-line bg-surface px-2.5 text-xs font-medium text-ink focus:border-brand focus:outline-none";
const dateClass = "h-10 rounded-xl border border-line bg-surface px-2 text-xs text-ink focus:border-brand focus:outline-none";

export function FilterBar({
  filters,
  categories,
}: {
  filters: TransactionFilters;
  categories: CategoryOption[];
}) {
  const active =
    Boolean(filters.q) ||
    Boolean(filters.categoryId) ||
    filters.type !== "all" ||
    Boolean(filters.from) ||
    Boolean(filters.to);

  return (
    <form method="get" action="/transactions" className="card space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Cari merchant atau catatan"
            maxLength={60}
            aria-label="Cari transaksi"
            className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="h-10 shrink-0 rounded-xl bg-brand px-3.5 text-xs font-semibold text-white dark:text-[#04120c]"
        >
          Cari
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 text-[11px] font-medium text-muted">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Filter
        </span>

        <select
          name="category"
          defaultValue={filters.categoryId ?? ""}
          aria-label="Filter kategori"
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className={selectClass}
        >
          <option value="">Semua kategori</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.icon} {category.name}
            </option>
          ))}
        </select>

        <select
          name="type"
          defaultValue={filters.type}
          aria-label="Filter tipe"
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className={selectClass}
        >
          <option value="all">Pribadi + usaha</option>
          <option value="personal">Pribadi</option>
          <option value="business">Usaha</option>
        </select>

        <label className="flex items-center gap-1 text-[11px] text-muted">
          Dari
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            aria-label="Dari tanggal"
            className={dateClass}
          />
        </label>
        <label className="flex items-center gap-1 text-[11px] text-muted">
          Sampai
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            aria-label="Sampai tanggal"
            className={dateClass}
          />
        </label>

        <button
          type="submit"
          className={cn(
            "h-9 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink hover:bg-surface-2",
          )}
        >
          Terapkan
        </button>

        {active ? (
          <a
            href="/transactions"
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </a>
        ) : null}
      </div>
    </form>
  );
}
