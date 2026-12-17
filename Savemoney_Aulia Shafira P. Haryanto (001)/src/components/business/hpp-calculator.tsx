"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { deleteHppRecipeAction, saveHppRecipeAction } from "@/lib/actions/hpp";
import type { BusinessActionResult } from "@/lib/actions/business";
import {
  HPP_UNITS,
  batchProfit,
  breakEvenUnits,
  computeHpp,
  marginAtPrice,
  marginScenarios,
} from "@/lib/hpp/calc";
import { defaultBatchUnits, laundryIngredientPreset } from "@/lib/hpp/preset";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

type Row = {
  key: string;
  name: string;
  packPrice: string;
  packQty: string;
  packUnit: string;
  qtyUsed: string;
  useUnit: string;
};

export type HppCalculatorProps = {
  product: { id: string; name: string; price: number; cost: number; unit: string };
  initialRecipe: {
    batchUnits: number;
    packagingCost: number;
    laborCost: number;
    otherCost: number;
    appliedAt: string | null;
  } | null;
  initialItems: {
    name: string;
    packPrice: number;
    packQty: number;
    packUnit: string;
    qtyUsed: number;
    useUnit: string;
  }[];
  businessType: string | null;
};

let rowCounter = 0;
function nextKey(): string {
  rowCounter += 1;
  return `row-${rowCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

const digitsOnly = (value: string) => value.replace(/[^\d]/g, "");
const decimalOnly = (value: string) => value.replace(/[^\d.,]/g, "");

function toNumber(value: string): number {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function blankRow(): Row {
  return {
    key: nextKey(),
    name: "",
    packPrice: "",
    packQty: "1",
    packUnit: "gram",
    qtyUsed: "",
    useUnit: "gram",
  };
}

function rowsFrom(
  items: HppCalculatorProps["initialItems"],
  businessType: string | null,
): Row[] {
  if (items.length > 0) {
    return items.map((item) => ({
      key: nextKey(),
      name: item.name,
      packPrice: String(item.packPrice),
      packQty: String(item.packQty),
      packUnit: item.packUnit,
      qtyUsed: String(item.qtyUsed),
      useUnit: item.useUnit,
    }));
  }
  if (businessType === "laundry") {
    return laundryIngredientPreset().map((item) => ({
      key: nextKey(),
      name: item.name,
      packPrice: String(item.packPrice),
      packQty: String(item.packQty),
      packUnit: item.packUnit,
      qtyUsed: String(item.qtyUsed),
      useUnit: item.useUnit ?? item.packUnit,
    }));
  }
  return [];
}

function UnitSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-12 w-full rounded-xl border border-line bg-surface px-2 text-[15px] text-ink focus:border-brand focus:outline-none"
    >
      {HPP_UNITS.map((unit) => (
        <option key={unit} value={unit}>
          {unit}
        </option>
      ))}
    </select>
  );
}

export function HppCalculator({
  product,
  initialRecipe,
  initialItems,
  businessType,
}: HppCalculatorProps) {
  const [rows, setRows] = useState<Row[]>(() => rowsFrom(initialItems, businessType));
  const [batchUnits, setBatchUnits] = useState(
    initialRecipe ? String(initialRecipe.batchUnits) : String(defaultBatchUnits(businessType)),
  );
  const [packagingCost, setPackagingCost] = useState(String(initialRecipe?.packagingCost ?? 0));
  const [laborCost, setLaborCost] = useState(String(initialRecipe?.laborCost ?? 0));
  const [otherCost, setOtherCost] = useState(String(initialRecipe?.otherCost ?? 0));

  const [saveState, saveAction, saving] = useActionState<BusinessActionResult | null, FormData>(
    saveHppRecipeAction,
    null,
  );
  const [deleteState, deleteAction, deleting] = useActionState<BusinessActionResult | null, FormData>(
    deleteHppRecipeAction,
    null,
  );

  const recipe = {
    batchUnits: toNumber(batchUnits),
    packagingCost: toNumber(packagingCost),
    laborCost: toNumber(laborCost),
    otherCost: toNumber(otherCost),
    ingredients: rows.map((row) => ({
      name: row.name.trim(),
      packPrice: toNumber(row.packPrice),
      packQty: toNumber(row.packQty),
      packUnit: row.packUnit,
      qtyUsed: toNumber(row.qtyUsed),
      useUnit: row.useUnit,
    })),
  };
  const breakdown = computeHpp(recipe);
  const hpp = breakdown.hppPerUnit;
  const scenarios = marginScenarios(hpp ?? 0);
  const marginNow = hpp === null ? 0 : marginAtPrice(product.price, hpp);
  const bep = breakEvenUnits(breakdown.batchCost, product.price);
  const profit = batchProfit(recipe, product.price);

  const itemsPayload = JSON.stringify(
    recipe.ingredients
      .filter((item) => item.name.length > 0)
      .map((item) => ({ ...item })),
  );

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function removeRow(key: string) {
    setRows((current) => current.filter((row) => row.key !== key));
  }

  function applyLaundryPreset() {
    setRows(
      laundryIngredientPreset().map((item) => ({
        key: nextKey(),
        name: item.name,
        packPrice: String(item.packPrice),
        packQty: String(item.packQty),
        packUnit: item.packUnit,
        qtyUsed: String(item.qtyUsed),
        useUnit: item.useUnit ?? item.packUnit,
      })),
    );
    setLaborCost((current) => (current === "0" ? "" : current));
  }

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <Link
          href="/usaha/hpp"
          className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-muted"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Semua HPP
        </Link>
        <h1 className="text-xl font-bold text-ink">{product.name}</h1>
        <p className="text-xs text-muted">
          Harga jual {formatRupiah(product.price)} / {product.unit} · HPP produk sekarang{" "}
          {formatRupiah(product.cost)}
          {initialRecipe?.appliedAt ? ` · dipakai ${initialRecipe.appliedAt}` : ""}
        </p>
      </header>

      <section className="card p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted">HPP per {product.unit}</p>
            <p className="mt-0.5 text-2xl font-bold text-ink">
              {hpp === null ? "Belum bisa dihitung" : formatRupiah(hpp)}
            </p>
          </div>
          {hpp === null ? (
            <Badge tone="warning">Jumlah produksi 0</Badge>
          ) : marginNow < 0 ? (
            <Badge tone="danger">Rugi {Math.abs(marginNow)}%</Badge>
          ) : (
            <Badge tone={marginNow >= 30 ? "success" : "neutral"}>Margin {marginNow}%</Badge>
          )}
        </div>
        <dl className="mt-3 space-y-1 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Bahan</dt>
            <dd className="font-medium text-ink">{formatRupiah(breakdown.materialCost)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Kemasan</dt>
            <dd className="font-medium text-ink">{formatRupiah(breakdown.packagingCost)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Tenaga kerja</dt>
            <dd className="font-medium text-ink">{formatRupiah(breakdown.laborCost)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Biaya lain</dt>
            <dd className="font-medium text-ink">{formatRupiah(breakdown.otherCost)}</dd>
          </div>
          <div className="flex justify-between gap-2 border-t border-line pt-1">
            <dt className="font-semibold text-ink">Total satu batch</dt>
            <dd className="font-bold text-ink">{formatRupiah(breakdown.batchCost)}</dd>
          </div>
        </dl>
      </section>

      <form action={saveAction} className="space-y-4" noValidate>
        <input type="hidden" name="productId" value={product.id} />
        <input type="hidden" name="items" value={itemsPayload} />

        <section className="card space-y-3 p-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Jumlah produksi &amp; biaya batch</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              Satu batch = sekali masak/satu kali cuci. HPP dibagi rata ke jumlah unit jadi.
            </p>
          </div>
          <Field label={`Jumlah ${product.unit} jadi per batch`} htmlFor="hppBatchUnits" error={saveState?.fieldErrors?.batchUnits}>
            <Input
              id="hppBatchUnits"
              inputMode="numeric"
              value={batchUnits}
              onChange={(event) => setBatchUnits(digitsOnly(event.target.value))}
              placeholder="10"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kemasan / batch" htmlFor="hppPackaging" error={saveState?.fieldErrors?.packagingCost}>
              <Input
                id="hppPackaging"
                inputMode="numeric"
                value={packagingCost}
                onChange={(event) => setPackagingCost(digitsOnly(event.target.value))}
                placeholder="5000"
              />
            </Field>
            <Field label="Tenaga kerja / batch" htmlFor="hppLabor" error={saveState?.fieldErrors?.laborCost}>
              <Input
                id="hppLabor"
                inputMode="numeric"
                value={laborCost}
                onChange={(event) => setLaborCost(digitsOnly(event.target.value))}
                placeholder="15000"
              />
            </Field>
          </div>
          <Field
            label="Biaya lain / batch"
            htmlFor="hppOther"
            hint="Gas, listrik, penyusutan alat."
            error={saveState?.fieldErrors?.otherCost}
          >
            <Input
              id="hppOther"
              inputMode="numeric"
              value={otherCost}
              onChange={(event) => setOtherCost(digitsOnly(event.target.value))}
              placeholder="2000"
            />
          </Field>
        </section>

        <section className="card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Bahan per batch</h2>
              <p className="mt-0.5 text-[11px] text-muted">
                Tulis harga beli satu kemasan, lalu jumlah yang terpakai. Satuan boleh beda (beli kg, pakai gram).
              </p>
            </div>
            <Badge tone="neutral">{rows.length} bahan</Badge>
          </div>

          {rows.length === 0 ? (
            <p className="rounded-xl bg-surface-2 p-3 text-xs text-muted">
              Belum ada bahan. Tambah satu per satu, atau pakai contoh resep laundry.
            </p>
          ) : null}

          <ul className="space-y-3">
            {rows.map((row, index) => (
              <li key={row.key} className="space-y-2 rounded-xl border border-line p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`${row.key}-name`} className="mb-1 block text-[11px] font-medium text-muted">
                      Bahan {index + 1}
                    </label>
                    <Input
                      id={`${row.key}-name`}
                      value={row.name}
                      onChange={(event) => updateRow(row.key, { name: event.target.value })}
                      placeholder="mis. deterjen"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    aria-label={`Hapus bahan ${row.name || index + 1}`}
                    className="mt-5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`${row.key}-price`} className="mb-1 block text-[11px] font-medium text-muted">
                      Harga beli (Rp)
                    </label>
                    <Input
                      id={`${row.key}-price`}
                      inputMode="numeric"
                      value={row.packPrice}
                      onChange={(event) => updateRow(row.key, { packPrice: digitsOnly(event.target.value) })}
                      placeholder="20000"
                    />
                  </div>
                  <div>
                    <label htmlFor={`${row.key}-packQty`} className="mb-1 block text-[11px] font-medium text-muted">
                      Isi kemasan
                    </label>
                    <Input
                      id={`${row.key}-packQty`}
                      inputMode="decimal"
                      value={row.packQty}
                      onChange={(event) => updateRow(row.key, { packQty: decimalOnly(event.target.value) })}
                      placeholder="1000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`${row.key}-packUnit`} className="mb-1 block text-[11px] font-medium text-muted">
                      Satuan kemasan
                    </label>
                    <UnitSelect
                      id={`${row.key}-packUnit`}
                      value={row.packUnit}
                      onChange={(value) => updateRow(row.key, { packUnit: value })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${row.key}-useUnit`} className="mb-1 block text-[11px] font-medium text-muted">
                      Satuan pakai
                    </label>
                    <UnitSelect
                      id={`${row.key}-useUnit`}
                      value={row.useUnit}
                      onChange={(value) => updateRow(row.key, { useUnit: value })}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor={`${row.key}-qty`} className="mb-1 block text-[11px] font-medium text-muted">
                    Terpakai per batch ({row.useUnit})
                  </label>
                  <Input
                    id={`${row.key}-qty`}
                    inputMode="decimal"
                    value={row.qtyUsed}
                    onChange={(event) => updateRow(row.key, { qtyUsed: decimalOnly(event.target.value) })}
                    placeholder="30"
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setRows((current) => [...current, blankRow()])}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah bahan
            </Button>
            <Button type="button" variant="ghost" onClick={applyLaundryPreset}>
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Contoh resep laundry
            </Button>
          </div>
        </section>

        {saveState?.error ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {saveState.error}
          </p>
        ) : null}
        {saveState?.fieldErrors?.ingredients ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {saveState.fieldErrors.ingredients} Periksa nama, isi kemasan, dan satuan bahan.
          </p>
        ) : null}
        {saveState?.ok && saveState.message ? (
          <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
            {saveState.message}
          </p>
        ) : null}

        <div className="grid gap-2 sm:grid-cols-2">
          <Button type="submit" variant="outline" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Simpan resep
          </Button>
          <Button type="submit" name="apply" value="1" disabled={saving || hpp === null || hpp <= 0}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Pakai sebagai HPP produk
          </Button>
        </div>
        <p className="text-[11px] text-muted">
          Menekan &ldquo;Pakai sebagai HPP&rdquo; juga menyimpan resep. Penjualan yang sudah tercatat tetap memakai HPP
          saat transaksi, jadi laba lama tidak berubah.
        </p>
      </form>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">Skenario harga jual</h2>
          <p className="mt-0.5 text-[11px] text-muted">
            Margin = laba dibagi harga jual. Harga dibulatkan ke rupiah terdekat.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {scenarios.map((scenario) => (
            <div key={scenario.percent} className="rounded-xl bg-surface-2 p-3 text-center">
              <p className="text-[11px] text-muted">Margin {scenario.percent}%</p>
              <p className="mt-1 text-sm font-bold text-ink">
                {hpp === null ? "—" : formatRupiah(scenario.price)}
              </p>
              <p className="text-[11px] text-muted">laba {hpp === null ? "—" : formatRupiah(scenario.profit)}</p>
            </div>
          ))}
        </div>
        <dl className="space-y-1 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Harga jual sekarang</dt>
            <dd className="font-medium text-ink">
              {formatRupiah(product.price)} · margin {marginNow}%
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">BEP ({product.unit})</dt>
            <dd className="font-medium text-ink">
              {bep === null ? "Harga jual belum diisi" : `${bep} ${product.unit}`}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Laba satu batch penuh</dt>
            <dd className={profit.profit < 0 ? "font-bold text-danger" : "font-bold text-ink"}>
              {formatRupiah(profit.profit)}
            </dd>
          </div>
        </dl>
        <p className="text-[11px] text-muted">
          BEP {bep === null ? "—" : `${bep} ${product.unit}`} berarti baru balik modal setelah segitu terjual pada harga{" "}
          {formatRupiah(product.price)}. Satu batch berisi {breakdown.batchUnits} {product.unit}, omzet{" "}
          {formatRupiah(profit.revenue)}.
        </p>
      </section>

      {initialRecipe ? (
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm("Hapus resep HPP produk ini? HPP yang sudah tersimpan tidak berubah.")) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="productId" value={product.id} />
          {deleteState?.error ? (
            <p role="alert" className="mb-2 text-xs font-medium text-danger">
              {deleteState.error}
            </p>
          ) : null}
          {deleteState?.ok && deleteState.message ? (
            <p role="status" className="mb-2 text-xs font-medium text-brand-strong dark:text-brand">
              {deleteState.message}
            </p>
          ) : null}
          <Button type="submit" variant="ghost" disabled={deleting} className="text-danger">
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Hapus resep
          </Button>
        </form>
      ) : null}
    </div>
  );
}
