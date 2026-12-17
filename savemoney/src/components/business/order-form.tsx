"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { saveOrderAction } from "@/lib/actions/orders";
import type { BusinessActionResult } from "@/lib/actions/business";
import { computeOrderTotals, orderRemaining } from "@/lib/business/orders";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

export type OrderProductOption = {
  id: string;
  name: string;
  price: number;
  unit: string;
};

export type OrderCustomerOption = {
  id: string;
  name: string;
  phone: string | null;
};

type CartLine = { productId: string; name: string; price: number; unit: string; qty: number };

export function OrderForm({
  products,
  customers,
  today,
}: {
  products: OrderProductOption[];
  customers: OrderCustomerOption[];
  today: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    saveOrderAction,
    null,
  );
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [pickupAt, setPickupAt] = useState(today);
  const [deliveryType, setDeliveryType] = useState<"pickup" | "delivery">("pickup");
  const [dpAmount, setDpAmount] = useState(0);
  const [dpMethod, setDpMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [pick, setPick] = useState("");
  const [pickQty, setPickQty] = useState(1);

  const totals = useMemo(() => computeOrderTotals(lines), [lines]);
  const remaining = orderRemaining(totals.total, dpAmount);

  useEffect(() => {
    if (state?.ok && state.orderId) router.push(`/usaha/pesanan/${state.orderId}`);
  }, [state, router]);

  const selectedCustomer = customers.find((customer) => customer.id === customerId) ?? null;

  function addLine() {
    const product = products.find((item) => item.id === pick);
    if (!product) return;
    const qty = Math.max(1, Math.trunc(pickQty));
    setLines((current) => {
      const found = current.find((line) => line.productId === product.id);
      if (found) {
        return current.map((line) =>
          line.productId === product.id ? { ...line, qty: line.qty + qty } : line,
        );
      }
      return [
        ...current,
        { productId: product.id, name: product.name, price: product.price, unit: product.unit, qty },
      ];
    });
    setPick("");
    setPickQty(1);
  }

  function changeQty(productId: string, delta: number) {
    setLines((current) =>
      current
        .map((line) =>
          line.productId === productId ? { ...line, qty: Math.max(0, line.qty + delta) } : line,
        )
        .filter((line) => line.qty > 0),
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="items" value={JSON.stringify(lines.map((line) => ({ productId: line.productId, qty: line.qty })))} />
      <input type="hidden" name="customerId" value={customerId} />
      <input type="hidden" name="customerName" value={selectedCustomer?.name ?? customerName} />
      <input type="hidden" name="customerPhone" value={selectedCustomer?.phone ?? customerPhone} />
      <input type="hidden" name="pickupAt" value={pickupAt} />
      <input type="hidden" name="deliveryType" value={deliveryType} />
      <input type="hidden" name="dpAmount" value={dpAmount} />
      <input type="hidden" name="dpMethod" value={dpMethod} />
      <input type="hidden" name="note" value={note} />

      <section className="card space-y-3 p-4">
        <h2 className="text-sm font-semibold text-ink">Pelanggan</h2>
        <Field label="Pelanggan tetap (opsional)" htmlFor="order-customer">
          <select
            id="order-customer"
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink"
          >
            <option value="">Tulis manual</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </Field>
        {customerId ? (
          <p className="text-xs text-muted">
            {selectedCustomer?.name}
            {selectedCustomer?.phone ? ` · ${selectedCustomer.phone}` : " · nomor WA belum ada"}
          </p>
        ) : (
          <div className="space-y-3">
            <Field label="Nama pelanggan" htmlFor="order-name" error={state?.fieldErrors?.customerName}>
              <Input
                id="order-name"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Contoh: Rina"
                autoComplete="off"
              />
            </Field>
            <Field label="Nomor WA (opsional)" htmlFor="order-phone" hint="Dipakai untuk tombol kabari via wa.me.">
              <Input
                id="order-phone"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                placeholder="08xx"
                inputMode="tel"
                autoComplete="off"
              />
            </Field>
          </div>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-sm font-semibold text-ink">Tanggal ambil / kirim</h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDeliveryType("pickup")}
            className={`h-11 rounded-xl border text-sm font-semibold ${
              deliveryType === "pickup" ? "border-brand bg-brand-soft text-brand-strong dark:text-brand" : "border-line text-ink"
            }`}
          >
            Diambil
          </button>
          <button
            type="button"
            onClick={() => setDeliveryType("delivery")}
            className={`h-11 rounded-xl border text-sm font-semibold ${
              deliveryType === "delivery" ? "border-brand bg-brand-soft text-brand-strong dark:text-brand" : "border-line text-ink"
            }`}
          >
            Dikirim
          </button>
        </div>
        <Field label="Tanggal" htmlFor="order-date" error={state?.fieldErrors?.pickupAt}>
          <Input
            id="order-date"
            type="date"
            value={pickupAt}
            onChange={(event) => setPickupAt(event.target.value)}
          />
        </Field>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-sm font-semibold text-ink">Item pesanan</h2>
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="order-item" className="mb-1.5 block text-sm font-medium text-ink">
              Pilih item
            </label>
            <select
              id="order-item"
              value={pick}
              onChange={(event) => setPick(event.target.value)}
              className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink"
            >
              <option value="">Pilih…</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {formatRupiah(product.price)}
                </option>
              ))}
            </select>
          </div>
          <div className="w-20">
            <label htmlFor="order-qty" className="mb-1.5 block text-sm font-medium text-ink">
              Qty
            </label>
            <Input
              id="order-qty"
              type="number"
              min={1}
              value={pickQty}
              onChange={(event) => setPickQty(Number(event.target.value))}
              className="text-center"
            />
          </div>
        </div>
        <Button type="button" variant="secondary" size="md" className="w-full" onClick={addLine} disabled={!pick}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah item
        </Button>

        {lines.length === 0 ? (
          <p className="text-xs text-muted">Belum ada item. Pilih dari daftar di atas.</p>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map((line) => (
              <li key={line.productId} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{line.name}</p>
                  <p className="text-[11px] text-muted">
                    {formatRupiah(line.price)} / {line.unit} · {formatRupiah(line.price * line.qty)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Kurangi ${line.name}`}
                    onClick={() => changeQty(line.productId, -1)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-ink"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="w-7 text-center text-sm font-semibold text-ink">{line.qty}</span>
                  <button
                    type="button"
                    aria-label={`Tambah ${line.name}`}
                    onClick={() => changeQty(line.productId, 1)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-ink"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${line.name}`}
                    onClick={() => setLines((current) => current.filter((item) => item.productId !== line.productId))}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="rounded-xl bg-surface-2 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted">Total pesanan</span>
            <span className="font-semibold text-ink">{formatRupiah(totals.total)}</span>
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-sm font-semibold text-ink">DP (opsional)</h2>
        <Field label="Nominal DP" htmlFor="order-dp" hint="DP dihitung sebagai pembayaran sebagian saat pesanan selesai.">
          <Input
            id="order-dp"
            type="number"
            min={0}
            max={totals.total}
            value={dpAmount}
            onChange={(event) => setDpAmount(Math.max(0, Number(event.target.value) || 0))}
            inputMode="numeric"
          />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: "cash", label: "Tunai" },
            { value: "qris", label: "QRIS" },
            { value: "transfer", label: "Transfer" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setDpMethod(option.value)}
              className={`h-11 rounded-xl border text-sm font-semibold ${
                dpMethod === option.value ? "border-brand bg-brand-soft text-brand-strong dark:text-brand" : "border-line text-ink"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Sisa saat selesai</span>
          <span className="font-semibold text-ink">{formatRupiah(remaining)}</span>
        </div>
        <Field label="Catatan (opsional)" htmlFor="order-note">
          <Input
            id="order-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Contoh: tanpa sambal, ambil sore"
            maxLength={200}
          />
        </Field>
      </section>

      {state?.error ? (
        <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-medium text-danger">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={pending || lines.length === 0}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Simpan pesanan
      </Button>
    </form>
  );
}
