"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import type { BusinessActionResult } from "@/lib/actions/business";
import { orderStatusLabel, type OrderStatus } from "@/lib/business/orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function OrderStatusActions({
  orderId,
  next,
}: {
  orderId: string;
  next: OrderStatus | null;
}) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    updateOrderStatusAction,
    null,
  );
  const [cancelling, setCancelling] = useState(false);

  return (
    <div className="space-y-3">
      {next ? (
        <form action={formAction}>
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="status" value={next} />
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {next === "selesai" ? "Selesaikan & buat nota" : `Tandai ${orderStatusLabel(next)}`}
          </Button>
        </form>
      ) : null}

      {cancelling ? (
        <form action={formAction} className="space-y-2">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="status" value="batal" />
          <label htmlFor="cancel-reason" className="block text-sm font-medium text-ink">
            Alasan batal
          </label>
          <Input id="cancel-reason" name="reason" placeholder="Contoh: pelanggan tidak jadi" maxLength={200} />
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="md" className="flex-1" onClick={() => setCancelling(false)}>
              Kembali
            </Button>
            <Button type="submit" variant="danger" size="md" className="flex-1" disabled={pending}>
              Batalkan pesanan
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="outline" size="md" className="w-full" onClick={() => setCancelling(true)}>
          Batalkan pesanan
        </Button>
      )}

      {state?.error ? (
        <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.ok && state.message ? (
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm font-medium text-brand-strong dark:text-brand">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
