"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Archive, Calculator, Loader2, Pencil, Plus, X } from "lucide-react";
import {
  saveProductAction,
  setProductArchivedAction,
  type BusinessActionResult,
} from "@/lib/actions/business";
import type { ProductWithStock } from "@/lib/queries/business";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah, cn } from "@/lib/utils";

type TemplateProps = {
  itemNoun: string;
  defaultKind: string;
  units: string[];
  stockMode: "off" | "optional" | "primary";
};

export function ProductManager({
  products,
  template,
}: {
  products: ProductWithStock[];
  template: TemplateProps;
}) {
  const [editing, setEditing] = useState<ProductWithStock | null>(null);
  const [open, setOpen] = useState(products.length === 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {products.length} {template.itemNoun.toLowerCase()} aktif
        </p>
        <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah
        </Button>
      </div>

      {open || editing ? (
        <div className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {editing ? `Ubah ${editing.name}` : `${template.itemNoun} baru`}
            </h2>
            <button
              type="button"
              onClick={() => { setEditing(null); setOpen(false); }}
              aria-label="Tutup form"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <ProductForm
            key={editing?.id ?? "new"}
            product={editing}
            template={template}
            onDone={() => { setEditing(null); setOpen(false); }}
          />
        </div>
      ) : null}

      {products.length === 0 ? (
        <div className="card p-5 text-center">
          <p className="text-sm font-semibold text-ink">Belum ada {template.itemNoun.toLowerCase()}</p>
          <p className="mt-1 text-xs text-muted">
            Tambahkan minimal satu supaya kasir bisa dipakai. Harga jual dan HPP bisa diubah kapan saja.
          </p>
        </div>
      ) : (
        <ul className="card divide-y divide-line p-0">
          {products.map((product) => (
            <li key={product.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-ink">{product.name}</p>
                  {product.trackStock ? (
                    <Badge tone={product.stock <= product.minStock ? "danger" : "neutral"}>
                      stok {product.stock} {product.unit}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-[11px] text-muted">
                  {formatRupiah(product.price)} / {product.unit} · HPP {formatRupiah(product.cost)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Link
                  href={`/usaha/hpp/${product.id}`}
                  aria-label={`Hitung HPP ${product.name}`}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                >
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => { setEditing(product); setOpen(false); }}
                  aria-label={`Ubah ${product.name}`}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <form action={setProductArchivedAction}>
                  <input type="hidden" name="id" value={product.id} />
                  <input type="hidden" name="archived" value="1" />
                  <button
                    type="submit"
                    aria-label={`Arsipkan ${product.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                  >
                    <Archive className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      {products.some((product) => product.isArchived) ? (
        <p className="text-[11px] text-muted">
          Item yang sudah pernah terjual tidak dihapus, hanya diarsipkan agar riwayat nota tetap utuh.
        </p>
      ) : null}
    </div>
  );
}

function ProductForm({
  product,
  template,
  onDone,
}: {
  product: ProductWithStock | null;
  template: TemplateProps;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    saveProductAction,
    null,
  );
  const stockAvailable = template.stockMode !== "off";
  const [trackStock, setTrackStock] = useState(
    product ? product.trackStock : template.stockMode === "primary",
  );

  if (state?.ok) {
    return (
      <div className="space-y-3">
        <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
          {state.message ?? "Tersimpan."}
        </p>
        <Button type="button" onClick={onDone} className="w-full">
          Selesai
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3" noValidate>
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <input type="hidden" name="kind" value={product?.kind ?? template.defaultKind} />

      <Field label={`Nama ${template.itemNoun.toLowerCase()}`} htmlFor="productName" error={state?.fieldErrors?.name}>
        <Input id="productName" name="name" defaultValue={product?.name ?? ""} placeholder="Kopi sachet" />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Harga jual" htmlFor="productPrice" error={state?.fieldErrors?.price}>
          <Input
            id="productPrice"
            name="price"
            inputMode="numeric"
            defaultValue={product ? String(product.price) : ""}
            placeholder="5000"
          />
        </Field>
        <Field label="HPP / modal" htmlFor="productCost" error={state?.fieldErrors?.cost}>
          <Input
            id="productCost"
            name="cost"
            inputMode="numeric"
            defaultValue={product ? String(product.cost) : "0"}
          />
        </Field>
      </div>

      <Field label="Satuan" htmlFor="productUnit" error={state?.fieldErrors?.unit}>
        <select
          id="productUnit"
          name="unit"
          defaultValue={product?.unit ?? template.units[0]}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
        >
          {template.units.map((unit) => (
            <option key={unit} value={unit}>
              {unit}
            </option>
          ))}
        </select>
      </Field>

      {stockAvailable ? (
        <div className={cn("space-y-3 rounded-xl bg-surface-2 p-3", trackStock && "pb-3")}>
          <label className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="text-sm font-medium text-ink">Lacak stok</span>
            <input
              type="checkbox"
              name="trackStock"
              checked={trackStock}
              onChange={(event) => setTrackStock(event.target.checked)}
              className="h-5 w-5 accent-[var(--brand)]"
            />
          </label>
          {trackStock ? (
            <Field label="Batas stok menipis" htmlFor="productMinStock" hint="Peringatan muncul saat stok ≤ angka ini.">
              <Input
                id="productMinStock"
                name="minStock"
                inputMode="numeric"
                defaultValue={String(product?.minStock ?? 5)}
              />
            </Field>
          ) : null}
        </div>
      ) : null}

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="flex-1">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {product ? "Simpan perubahan" : "Tambah"}
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
      </div>
    </form>
  );
}
