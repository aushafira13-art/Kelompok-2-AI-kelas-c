"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { createSaleAction, type BusinessActionResult } from "@/lib/actions/business";
import type { ProductWithStock } from "@/lib/queries/business";
import { computeSaleTotals, quickCashOptions, remainingDue } from "@/lib/business/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatRupiah } from "@/lib/utils";

type CartLine = {
  productId: string;
  name: string;
  unit: string;
  price: number;
  cost: number;
  qty: number;
};

type CustomerOption = { id: string; name: string; phone: string | null; unpaid: number };

const PAYMENT_METHODS = [
  { value: "cash", label: "Tunai" },
  { value: "qris", label: "QRIS" },
  { value: "transfer", label: "Transfer" },
  { value: "kasbon", label: "Kasbon" },
] as const;

export function PointOfSale({
  products,
  customers,
  template,
}: {
  products: ProductWithStock[];
  customers: CustomerOption[];
  template: { itemNoun: string; orders: boolean; kasbon: boolean };
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    createSaleAction,
    null,
  );
  const [clientKey] = useState(() => crypto.randomUUID());
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountType, setDiscountType] = useState<"rp" | "percent">("rp");
  const [discountValue, setDiscountValue] = useState("");
  const [method, setMethod] = useState<(typeof PAYMENT_METHODS)[number]["value"]>("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [dp, setDp] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [dueAt, setDueAt] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 2);
    return date.toISOString().slice(0, 10);
  });

  const totals = useMemo(
    () =>
      computeSaleTotals(cart, {
        type: discountType,
        value: Number(discountValue.replace(/\D/g, "")) || 0,
      }),
    [cart, discountType, discountValue],
  );

  useEffect(() => {
    if (state?.saleId) {
      router.push(`/usaha/nota/${state.saleId}`);
    }
  }, [state?.saleId, router]);

  function addToCart(product: ProductWithStock) {
    setCart((current) => {
      const found = current.find((line) => line.productId === product.id);
      if (found) {
        return current.map((line) =>
          line.productId === product.id ? { ...line, qty: line.qty + 1 } : line,
        );
      }
      return [
        ...current,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit,
          price: product.price,
          cost: product.cost,
          qty: 1,
        },
      ];
    });
  }

  function setQty(productId: string, qty: number) {
    setCart((current) =>
      qty <= 0
        ? current.filter((line) => line.productId !== productId)
        : current.map((line) => (line.productId === productId ? { ...line, qty } : line)),
    );
  }

  const paidPreview =
    method === "kasbon"
      ? Math.min(Number(dp.replace(/\D/g, "")) || 0, totals.total)
      : method === "cash"
        ? Math.min(Number(cashReceived.replace(/\D/g, "")) || totals.total, totals.total)
        : totals.total;
  const duePreview = remainingDue(totals.total, paidPreview);
  const change =
    method === "cash" && Number(cashReceived.replace(/\D/g, "")) > totals.total
      ? Number(cashReceived.replace(/\D/g, "")) - totals.total
      : 0;
  const quickCash = quickCashOptions(totals.total);

  if (products.length === 0) {
    return (
      <div className="card p-5 text-center">
        <p className="text-sm font-semibold text-ink">Kasir belum bisa dipakai</p>
        <p className="mt-1 text-xs text-muted">
          Tambahkan {template.itemNoun.toLowerCase()} dulu di halaman Produk, lalu kembali ke sini.
        </p>
        <Button className="mt-3" onClick={() => router.push("/usaha/produk")}>
          Buka Produk
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="clientKey" value={clientKey} />
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          cart.map((line) => ({
            productId: line.productId,
            name: line.name,
            unit: line.unit,
            qty: line.qty,
            price: line.price,
            cost: line.cost,
          })),
        )}
      />
      <input type="hidden" name="discountType" value={discountType} />
      <input type="hidden" name="discountValue" value={Number(discountValue.replace(/\D/g, "")) || 0} />
      <input type="hidden" name="paymentMethod" value={method} />
      <input type="hidden" name="paidAmount" value={paidPreview} />
      <input type="hidden" name="customerId" value={customerId} />
      <input type="hidden" name="customerName" value={customerName} />
      <input type="hidden" name="note" value={note} />
      <input type="hidden" name="dueAt" value={template.orders ? dueAt : ""} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {products.map((product) => (
          <button
            key={product.id}
            type="button"
            onClick={() => addToCart(product)}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:bg-surface-2 active:scale-[0.99]"
          >
            <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{product.name}</span>
            <span className="mt-2 flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-brand-strong dark:text-brand">
                {formatRupiah(product.price)}
              </span>
              {product.trackStock ? (
                <span
                  className={cn(
                    "text-[10px]",
                    product.stock <= product.minStock ? "font-semibold text-danger" : "text-muted",
                  )}
                >
                  {product.stock} {product.unit}
                </span>
              ) : null}
            </span>
          </button>
        ))}
      </div>

      <section className="card p-4">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-muted" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">Keranjang</h2>
          <Badge className="ml-auto">{cart.reduce((sum, line) => sum + line.qty, 0)} item</Badge>
        </div>

        {cart.length === 0 ? (
          <p className="mt-3 text-xs text-muted">Ketuk {template.itemNoun.toLowerCase()} di atas untuk mulai.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {cart.map((line) => (
              <li key={line.productId} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{line.name}</p>
                  <p className="text-[11px] text-muted">
                    {formatRupiah(line.price)} × {line.qty} {line.unit}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setQty(line.productId, line.qty - 1)}
                    aria-label={`Kurangi ${line.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-2 text-ink"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold tabular-nums text-ink">{line.qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(line.productId, line.qty + 1)}
                    aria-label={`Tambah ${line.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-2 text-ink"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQty(line.productId, 0)}
                    aria-label={`Hapus ${line.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="col-span-1">
            <span className="mb-1 block text-[11px] font-medium text-muted">Diskon</span>
            <div className="flex gap-1">
              <Input
                inputMode="numeric"
                value={discountValue}
                onChange={(event) => setDiscountValue(event.target.value)}
                placeholder="0"
                className="h-11"
                aria-label="Nilai diskon"
              />
              <button
                type="button"
                onClick={() => setDiscountType((type) => (type === "rp" ? "percent" : "rp"))}
                className="h-11 w-12 shrink-0 rounded-xl border border-line bg-surface text-sm font-semibold text-ink"
                aria-label="Ganti jenis diskon"
              >
                {discountType === "rp" ? "Rp" : "%"}
              </button>
            </div>
          </label>
          <div className="col-span-1 text-right">
            <p className="text-[11px] text-muted">Total</p>
            <p className="text-xl font-bold tabular-nums text-ink">{formatRupiah(totals.total)}</p>
            {totals.discountAmount > 0 ? (
              <p className="text-[11px] text-muted">potongan {formatRupiah(totals.discountAmount)}</p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Pembayaran</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PAYMENT_METHODS.filter((option) => option.value !== "kasbon" || template.kasbon).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setMethod(option.value)}
              aria-pressed={method === option.value}
              className={cn(
                "h-11 rounded-xl border text-sm font-semibold transition-colors",
                method === option.value
                  ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                  : "border-line bg-surface text-ink hover:bg-surface-2",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {method === "cash" ? (
          <div className="mt-3 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCashReceived(String(totals.total))}
                className="h-11 shrink-0 rounded-lg bg-surface-2 px-3 text-xs font-semibold text-ink"
              >
                Pas
              </button>
              {quickCash.filter((amount) => amount !== totals.total).map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setCashReceived(String(amount))}
                  className="h-11 shrink-0 rounded-lg bg-surface-2 px-3 text-xs font-semibold text-ink"
                >
                  {formatRupiah(amount, { withSymbol: false })}
                </button>
              ))}
            </div>
            <Input
              inputMode="numeric"
              value={cashReceived}
              onChange={(event) => setCashReceived(event.target.value)}
              placeholder={`Uang diterima, mis. ${totals.total}`}
              aria-label="Uang diterima"
            />
            {change > 0 ? (
              <p className="text-xs font-medium text-brand-strong dark:text-brand">
                Kembalian {formatRupiah(change)}
              </p>
            ) : null}
          </div>
        ) : null}

        {method === "kasbon" ? (
          <div className="mt-3 space-y-2">
            <Input
              inputMode="numeric"
              value={dp}
              onChange={(event) => setDp(event.target.value)}
              placeholder="DP sekarang (boleh 0)"
              aria-label="DP kasbon"
            />
            <p className="text-xs text-muted">Sisa jadi kasbon: {formatRupiah(duePreview)}</p>
          </div>
        ) : null}

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label>
            <span className="mb-1 block text-[11px] font-medium text-muted">Pelanggan (opsional)</span>
            <select
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="">Tanpa pelanggan</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                  {customer.unpaid > 0 ? ` · kasbon ${formatRupiah(customer.unpaid)}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-[11px] font-medium text-muted">
              {customerId ? "Catatan" : "Nama pelanggan / catatan"}
            </span>
            <Input
              value={customerId ? note : customerName}
              onChange={(event) => (customerId ? setNote(event.target.value) : setCustomerName(event.target.value))}
              placeholder={customerId ? "mis. tanpa gula" : "mis. Bu Siti"}
              className="h-11"
            />
          </label>
        </div>

        {template.orders ? (
          <label className="mt-3 block">
            <span className="mb-1 block text-[11px] font-medium text-muted">Estimasi selesai</span>
            <Input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} className="h-11" />
          </label>
        ) : null}
      </section>

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" disabled={pending || cart.length === 0} className="w-full">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Simpan transaksi · {formatRupiah(totals.total)}
      </Button>
      <p className="pb-2 text-center text-[11px] text-muted">
        Stok otomatis tercatat untuk item yang dilacak. Penjualan tetap bisa saat stok 0.
      </p>
    </form>
  );
}
