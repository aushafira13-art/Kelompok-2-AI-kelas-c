"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { saveBudgetsAction } from "@/lib/actions/settings";
import { buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";
import type { BudgetSetting } from "@/lib/queries/forecast";

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClasses({ size: "md", className: "w-full" })}>
      {pending ? "Menyimpan…" : "Simpan anggaran"}
    </button>
  );
}

export function BudgetForm({ items, period }: { items: BudgetSetting[]; period: string }) {
  const [state, formAction] = useActionState(saveBudgetsAction, null);

  return (
    <form action={formAction} className="mt-3 space-y-2">
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.categoryId} className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-base">
              {item.icon}
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor={`budget_${item.categoryId}`} className="block truncate text-xs font-medium text-ink">
                {item.name}
              </label>
              <p className="text-[10px] text-muted">
                Terpakai {formatRupiah(item.spent)}
                {item.amount > 0 ? ` dari ${formatRupiah(item.amount)}` : ""}
              </p>
            </div>
            <Input
              id={`budget_${item.categoryId}`}
              name={`budget_${item.categoryId}`}
              inputMode="numeric"
              placeholder="Tanpa batas"
              defaultValue={item.amount > 0 ? String(item.amount) : ""}
              className="w-28 shrink-0 text-right"
              aria-label={`Anggaran ${item.name}`}
            />
          </li>
        ))}
      </ul>

      <p className="text-[10px] leading-relaxed text-muted">
        Kosongkan kolom bila tidak ingin memakai anggaran. Anggaran berlaku untuk periode {period} dan
        bisa diubah kapan saja.
      </p>

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.saved ? (
        <p role="status" className="flex items-center gap-1 text-xs font-medium text-brand-strong dark:text-brand">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Anggaran disimpan.
        </p>
      ) : null}

      <SaveButton />
    </form>
  );
}
