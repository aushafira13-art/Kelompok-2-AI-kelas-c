"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { adjustStockAction, restockAction, type BusinessActionResult } from "@/lib/actions/business";
import type { ProductWithStock } from "@/lib/queries/business";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

function ProductSelect({ products, id }: { products: ProductWithStock[]; id: string }) {
  return (
    <select
      id={id}
      name="productId"
      className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
    >
      {products.map((product) => (
        <option key={product.id} value={product.id}>
          {product.name} · stok {product.stock} {product.unit}
        </option>
      ))}
    </select>
  );
}

export function RestockForm({ products }: { products: ProductWithStock[] }) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    restockAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <Field label="Barang" htmlFor="restockProduct" error={state?.fieldErrors?.productId}>
        <ProductSelect products={products} id="restockProduct" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Jumlah masuk" htmlFor="restockQty" error={state?.fieldErrors?.qty}>
          <Input id="restockQty" name="qty" inputMode="numeric" placeholder="12" />
        </Field>
        <Field label="Harga beli / unit" htmlFor="restockCost" hint="Modal baru ikut diperbarui." error={state?.fieldErrors?.unitCost}>
          <Input id="restockCost" name="unitCost" inputMode="numeric" placeholder="3000" />
        </Field>
      </div>
      <Field label="Catatan" htmlFor="restockNote">
        <Input id="restockNote" name="note" placeholder="mis. kulakan pasar" />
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
        Catat stok masuk + biaya
      </Button>
    </form>
  );
}

export function AdjustStockForm({ products }: { products: ProductWithStock[] }) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    adjustStockAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <Field label="Barang" htmlFor="adjustProduct" error={state?.fieldErrors?.productId}>
        <ProductSelect products={products} id="adjustProduct" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Perubahan" htmlFor="adjustDelta" hint="Pakai minus untuk mengurangi, mis. -2." error={state?.fieldErrors?.delta}>
          <Input id="adjustDelta" name="delta" inputMode="numeric" placeholder="-2" />
        </Field>
        <Field label="Alasan" htmlFor="adjustNote" error={state?.fieldErrors?.note}>
          <Input id="adjustNote" name="note" placeholder="mis. rusak / tumpah" />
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
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Sesuaikan stok
      </Button>
    </form>
  );
}
