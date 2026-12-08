import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings, getExpenses } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { formatDateID, toDateInputValue } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { ExpenseForm } from "@/components/business/money-forms";

export const metadata: Metadata = { title: "Pengeluaran" };

export default async function PengeluaranPage() {
  const user = await requireOnboardedUser();
  const [settings, expenses] = await Promise.all([getBusinessSettings(user.id), getExpenses(user.id, 40)]);
  const template = getTemplate(settings.businessType);
  const monthKey = toDateInputValue(new Date()).slice(0, 7);
  const monthTotal = expenses
    .filter((expense) => toDateInputValue(expense.date).startsWith(monthKey))
    .reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Pengeluaran</h1>
        <p className="mt-0.5 text-xs text-muted">
          Biaya bulan ini {formatRupiah(monthTotal)}. Pengeluaran mengurangi laba bersih, bukan omzet.
        </p>
      </header>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Catat pengeluaran</h2>
        <div className="mt-3">
          <ExpenseForm categories={template.expenseCategories} defaultDate={toDateInputValue(new Date())} />
        </div>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Riwayat</h2>
        {expenses.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Belum ada pengeluaran dicatat.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{expense.category}</p>
                  <p className="text-[11px] text-muted">
                    {formatDateID(expense.date, { day: "numeric", month: "short", year: "numeric" })}
                    {expense.note ? ` · ${expense.note}` : ""}
                  </p>
                </div>
                <p className="money shrink-0 text-sm font-semibold text-ink">{formatRupiah(expense.amount)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
