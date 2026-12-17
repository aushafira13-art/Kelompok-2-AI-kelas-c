"use client";

import { useActionState } from "react";

import { updatePaymentNoteAction, type PaymentNoteState } from "@/lib/actions/subscriptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PaymentNoteForm({ paymentId, note }: { paymentId: string; note: string | null }) {
  const [state, formAction, pending] = useActionState<PaymentNoteState, FormData>(
    updatePaymentNoteAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="paymentId" value={paymentId} />
      <label htmlFor="payment-note" className="text-sm font-medium text-ink">
        Catatan (opsional)
      </label>
      <p className="text-xs text-muted">
        Tulis nama pengirim atau jam bayar supaya admin mudah mencocokkan pembayaranmu.
      </p>
      <Input
        id="payment-note"
        name="note"
        defaultValue={note ?? ""}
        maxLength={200}
        placeholder="Contoh: Budi, bayar jam 19.10"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan catatan"}
        </Button>
        {state?.error ? <p className="text-xs text-danger">{state.error}</p> : null}
        {state?.ok ? (
          <p className="text-xs font-medium text-brand-strong dark:text-brand">{state.message}</p>
        ) : null}
      </div>
    </form>
  );
}
