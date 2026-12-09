"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { saveBusinessProfileAction, type BusinessActionResult } from "@/lib/actions/business";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

export type BusinessProfileValues = {
  name: string;
  contact: string;
  address: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  qrisLabel: string;
};

export function BusinessProfileForm({ values }: { values: BusinessProfileValues }) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    saveBusinessProfileAction,
    null,
  );

  return (
    <form action={formAction} className="mt-3 space-y-3" noValidate>
      <Field label="Nama usaha" htmlFor="businessName" error={state?.fieldErrors?.name}>
        <Input id="businessName" name="name" defaultValue={values.name} placeholder="Warung Bu Sari" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Kontak / WhatsApp" htmlFor="businessContact" error={state?.fieldErrors?.contact}>
          <Input id="businessContact" name="contact" defaultValue={values.contact} placeholder="0812…" />
        </Field>
        <Field label="Alamat" htmlFor="businessAddress" error={state?.fieldErrors?.address}>
          <Input id="businessAddress" name="address" defaultValue={values.address} placeholder="Jl. Melati 3" />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Bank" htmlFor="businessBank" error={state?.fieldErrors?.bankName}>
          <Input id="businessBank" name="bankName" defaultValue={values.bankName} placeholder="BCA" />
        </Field>
        <Field label="Nomor rekening" htmlFor="businessAccount" error={state?.fieldErrors?.accountNumber}>
          <Input id="businessAccount" name="accountNumber" defaultValue={values.accountNumber} inputMode="numeric" />
        </Field>
        <Field label="Atas nama" htmlFor="businessHolder" error={state?.fieldErrors?.accountHolder}>
          <Input id="businessHolder" name="accountHolder" defaultValue={values.accountHolder} />
        </Field>
      </div>
      <Field
        label="Label QRIS"
        htmlFor="businessQris"
        hint="Tulis keterangan singkat, mis. “QRIS Warung Bu Sari”. Tidak perlu unggah gambar."
        error={state?.fieldErrors?.qrisLabel}
      >
        <Input id="businessQris" name="qrisLabel" defaultValue={values.qrisLabel} />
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
        Simpan profil usaha
      </Button>
    </form>
  );
}
