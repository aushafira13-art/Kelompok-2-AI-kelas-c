"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { updateAllowanceAction } from "@/lib/actions/settings";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClasses({ size: "md", className: "w-full" })}>
      {pending ? "Menyimpan…" : "Simpan uang saku"}
    </button>
  );
}

export function AllowanceForm({
  monthlyIncome,
  incomeDay,
}: {
  monthlyIncome: number;
  incomeDay: number;
}) {
  const [state, formAction] = useActionState(updateAllowanceAction, null);
  const errorFor = (field: string) => state?.fieldErrors?.[field];

  return (
    <form action={formAction} className="mt-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Uang saku per bulan" htmlFor="monthlyIncome" error={errorFor("monthlyIncome")}>
          <Input
            id="monthlyIncome"
            name="monthlyIncome"
            inputMode="numeric"
            defaultValue={monthlyIncome > 0 ? String(monthlyIncome) : ""}
            placeholder="1500000"
            required
          />
        </Field>
        <Field
          label="Tanggal masuk"
          htmlFor="incomeDay"
          hint="1–31, dipakai untuk siklus bulanan."
          error={errorFor("incomeDay")}
        >
          <Input
            id="incomeDay"
            name="incomeDay"
            type="number"
            min={1}
            max={31}
            defaultValue={incomeDay}
            required
          />
        </Field>
      </div>

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.saved ? (
        <p role="status" className="flex items-center gap-1 text-xs font-medium text-brand-strong dark:text-brand">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Uang saku diperbarui. Ringkasan beranda ikut menyesuaikan.
        </p>
      ) : null}

      <SaveButton />
    </form>
  );
}
