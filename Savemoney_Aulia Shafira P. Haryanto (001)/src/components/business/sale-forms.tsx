"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import {
  addSalePaymentAction,
  cancelSaleAction,
  type BusinessActionResult,
} from "@/lib/actions/business";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

export function AddPaymentForm({ saleId, remaining }: { saleId: string; remaining: number }) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    addSalePaymentAction,
    null,
  );

  if (remaining <= 0) return null;

  return (
    <form action={formAction} className="space-y-2" noValidate>
      <input type="hidden" name="saleId" value={saleId} />
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <Field label="Jumlah bayar" htmlFor="paymentAmount" error={state?.fieldErrors?.amount}>
          <Input
            id="paymentAmount"
            name="amount"
            inputMode="numeric"
            defaultValue={String(remaining)}
            placeholder="0"
          />
        </Field>
        <Field label="Metode" htmlFor="paymentMethod">
          <select
            id="paymentMethod"
            name="method"
            defaultValue="cash"
            className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
          >
            <option value="cash">Tunai</option>
            <option value="qris">QRIS</option>
            <option value="transfer">Transfer</option>
          </select>
        </Field>
        <div className="flex items-end">
          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Catat
          </Button>
        </div>
      </div>
      <p className="text-[11px] text-muted">Sisa tagihan saat ini {formatRupiah(remaining)}.</p>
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
    </form>
  );
}

export function CancelSaleForm({ saleId }: { saleId: string }) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    cancelSaleAction,
    null,
  );

  return (
    <details className="rounded-xl border border-line bg-surface p-3">
      <summary className="cursor-pointer text-xs font-semibold text-muted">Batalkan nota</summary>
      <form action={formAction} className="mt-2 space-y-2" noValidate>
        <input type="hidden" name="saleId" value={saleId} />
        <Field label="Alasan pembatalan" htmlFor="cancelReason" hint="Nota tidak dihapus, hanya ditandai batal.">
          <Input id="cancelReason" name="reason" placeholder="mis. salah input" />
        </Field>
        <Button type="submit" variant="danger" size="sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Batalkan dan kembalikan stok
        </Button>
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
      </form>
    </details>
  );
}
