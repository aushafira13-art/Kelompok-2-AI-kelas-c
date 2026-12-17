import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import type { BudgetProgress } from "@/lib/forecast/forecast";
import { budgetStatus } from "@/lib/forecast/messages";
import { cn, formatRupiah } from "@/lib/utils";

const barTone = {
  ok: "bg-brand",
  near: "bg-accent",
  over: "bg-danger",
};

export function BudgetProgressList({ budgets }: { budgets: BudgetProgress[] }) {
  return (
    <section className="card animate-rise p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">Anggaran kategori</h2>
        <Link
          href="/pengaturan#anggaran"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-strong dark:text-brand"
        >
          Atur
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      {budgets.length === 0 ? (
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Belum ada anggaran. Anggaran per kategori opsional — isi kalau ingin dapat peringatan saat
          pengeluaran mendekati batas.
        </p>
      ) : (
        <ul className="mt-2 space-y-3">
          {budgets.map((budget) => {
            const status = budgetStatus(budget);
            const ratio = budget.amount > 0 ? budget.spent / budget.amount : 0;
            const width = Math.min(100, Math.round(ratio * 100));

            return (
              <li key={budget.categoryId}>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="flex min-w-0 items-center gap-1.5 font-medium text-ink">
                    <span aria-hidden="true">{budget.icon}</span>
                    <span className="truncate">{budget.name}</span>
                    {status === "over" ? (
                      <TriangleAlert className="h-3 w-3 shrink-0 text-danger" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className={cn("money shrink-0", status === "over" ? "text-danger" : "text-muted")}>
                    {formatRupiah(budget.spent)} / {formatRupiah(budget.amount)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={cn("h-full rounded-full transition-[width]", barTone[status])}
                    style={{ width: `${width}%` }}
                  />
                </div>
                <p
                  className={cn(
                    "mt-0.5 text-[10px]",
                    status === "over" ? "font-medium text-danger" : "text-muted",
                  )}
                >
                  {status === "over"
                    ? `Lewat ${formatRupiah(budget.spent - budget.amount)} dari anggaran`
                    : status === "near"
                      ? `Sisa ${formatRupiah(budget.amount - budget.spent)} — mendekati batas`
                      : `Sisa ${formatRupiah(budget.amount - budget.spent)}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
