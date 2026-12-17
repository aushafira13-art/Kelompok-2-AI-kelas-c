"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { saveCashCloseAction, saveExpenseAction, type BusinessActionResult } from "@/lib/actions/business";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

export function ExpenseForm({
  categories,
  defaultDate,
}: {
  categories: string[];
  defaultDate: string;
}) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    saveExpenseAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Kategori" htmlFor="expenseCategory" error={state?.fieldErrors?.category}>
          <select
            id="expenseCategory"
            name="category"
            className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Jumlah" htmlFor="expenseAmount" error={state?.fieldErrors?.amount}>
          <Input id="expenseAmount" name="amount" inputMode="numeric" placeholder="25000" />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tanggal" htmlFor="expenseDate">
          <Input id="expenseDate" name="date" type="date" defaultValue={defaultDate} />
        </Field>
        <Field label="Catatan" htmlFor="expenseNote" error={state?.fieldErrors?.note}>
          <Input id="expenseNote" name="note" placeholder="mis. beli gas 3 kg" />
        </Field>
      </div>
      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.ok && state.message ? (
        <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
          {state.message}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Catat pengeluaran
      </Button>
    </form>
  );
}

export function CashCloseForm({
  cashSales,
  cashExpenses,
  existing,
}: {
  cashSales: number;
  cashExpenses: number;
  existing: { countedCash: number; difference: number } | null;
}) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    saveCashCloseAction,
    null,
  );
  const expected = cashSales - cashExpenses;
  const [counted, setCounted] = useState(existing ? String(existing.countedCash) : "");
  const diff = counted ? (Number(counted.replace(/\D/g, "")) || 0) - expected : 0;

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <dl className="grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3 text-center">
        <div>
          <dt className="text-[10px] uppercase tracking-wide text-muted">Tunai masuk</dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{formatRupiah(cashSales)}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wide text-muted">Tunai keluar</dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{formatRupiah(cashExpenses)}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wide text-muted">Seharusnya</dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums text-brand-strong dark:text-brand">
            {formatRupiah(expected)}
          </dd>
        </div>
      </dl>

      <Field label="Uang tunai yang dihitung" htmlFor="countedCash" error={state?.fieldErrors?.countedCash}>
        <Input
          id="countedCash"
          name="countedCash"
          inputMode="numeric"
          value={counted}
          onChange={(event) => setCounted(event.target.value)}
          placeholder={String(Math.max(0, expected))}
        />
      </Field>
      {counted ? (
        <p className={`text-xs font-medium ${diff === 0 ? "text-brand-strong dark:text-brand" : "text-danger"}`}>
          {diff === 0 ? "Kas pas." : `Selisih ${formatRupiah(Math.abs(diff))} (${diff > 0 ? "lebih" : "kurang"}).`}
        </p>
      ) : null}

      <Field label="Catatan (opsional)" htmlFor="cashCloseNote">
        <Input id="cashCloseNote" name="note" placeholder="mis. ada uang pinjam laci" />
      </Field>

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.ok && state.message ? (
        <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Simpan tutup kasir
      </Button>
    </form>
  );
}
