"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { updatePaymentInfoAction, type PaymentInfoFormState } from "@/lib/actions/payment-info";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

type Values = {
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  ewalletName: string | null;
  ewalletNumber: string | null;
};

export function PaymentInfoForm({ values }: { values: Values }) {
  const [state, formAction, pending] = useActionState(updatePaymentInfoAction, null as PaymentInfoFormState);
  const errorFor = (field: string) => state?.fieldErrors?.[field];

  return (
    <form action={formAction} className="mt-3 space-y-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="Bank" htmlFor="bankName" error={errorFor("bankName")}>
          <Input id="bankName" name="bankName" defaultValue={values.bankName ?? ""} placeholder="BCA" />
        </Field>
        <Field label="Nomor rekening" htmlFor="accountNumber" error={errorFor("accountNumber")}>
          <Input
            id="accountNumber"
            name="accountNumber"
            inputMode="numeric"
            defaultValue={values.accountNumber ?? ""}
            placeholder="1234567890"
          />
        </Field>
        <Field label="Atas nama" htmlFor="accountHolder" error={errorFor("accountHolder")}>
          <Input id="accountHolder" name="accountHolder" defaultValue={values.accountHolder ?? ""} placeholder="Nama kamu" />
        </Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="E-wallet" htmlFor="ewalletName" error={errorFor("ewalletName")}>
          <Input id="ewalletName" name="ewalletName" defaultValue={values.ewalletName ?? ""} placeholder="GoPay / OVO / DANA" />
        </Field>
        <Field label="Nomor e-wallet" htmlFor="ewalletNumber" error={errorFor("ewalletNumber")}>
          <Input
            id="ewalletNumber"
            name="ewalletNumber"
            inputMode="tel"
            defaultValue={values.ewalletNumber ?? ""}
            placeholder="0812 3456 7890"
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
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Info pembayaran tersimpan.
        </p>
      ) : null}

      <button type="submit" disabled={pending} className={buttonClasses({ size: "md" })}>
        {pending ? "Menyimpan…" : "Simpan info pembayaran"}
      </button>
    </form>
  );
}
