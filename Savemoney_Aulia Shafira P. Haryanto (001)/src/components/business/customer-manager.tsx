"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2, Plus, X } from "lucide-react";
import { saveCustomerAction, type BusinessActionResult } from "@/lib/actions/business";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  note: string | null;
  unpaid: number;
  transactions: number;
  lastVisit: Date | null;
};

export function CustomerManager({ customers }: { customers: CustomerRow[] }) {
  const [open, setOpen] = useState(customers.length === 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{customers.length} pelanggan</p>
        <Button size="sm" onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          {open ? "Tutup" : "Tambah"}
        </Button>
      </div>

      {open ? (
        <div className="card p-4">
          <CustomerForm onDone={() => setOpen(false)} />
        </div>
      ) : null}

      {customers.length === 0 ? (
        <div className="card p-5 text-center">
          <p className="text-sm font-semibold text-ink">Belum ada pelanggan</p>
          <p className="mt-1 text-xs text-muted">
            Simpan nama pelanggan tetap supaya kasbon dan riwayat belanja mudah dilacak.
          </p>
        </div>
      ) : (
        <ul className="card divide-y divide-line p-0">
          {customers.map((customer) => (
            <li key={customer.id}>
              <Link href={`/usaha/pelanggan/${customer.id}`} className="flex min-h-[56px] items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-ink">{customer.name}</p>
                    {customer.unpaid > 0 ? <Badge tone="warning">kasbon {formatRupiah(customer.unpaid)}</Badge> : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {customer.transactions} transaksi
                    {customer.phone ? ` · ${customer.phone}` : ""}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CustomerForm({ onDone }: { onDone: () => void }) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    saveCustomerAction,
    null,
  );

  if (state?.ok) {
    return (
      <div className="space-y-3">
        <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
          {state.message ?? "Tersimpan."}
        </p>
        <Button className="w-full" onClick={onDone}>
          Selesai
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <Field label="Nama pelanggan" htmlFor="customerName" error={state?.fieldErrors?.name}>
        <Input id="customerName" name="name" placeholder="Bu Siti" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="WhatsApp" htmlFor="customerPhone" hint="Dipakai untuk tombol tagih." error={state?.fieldErrors?.phone}>
          <Input id="customerPhone" name="phone" inputMode="tel" placeholder="0812…" />
        </Field>
        <Field label="Catatan" htmlFor="customerNote">
          <Input id="customerNote" name="note" placeholder="mis. langganan kopi" />
        </Field>
      </div>
      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Simpan pelanggan
      </Button>
    </form>
  );
}
