"use client";

import { useActionState, useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { saveEventBudgetAction, type EventBudgetFormState } from "@/lib/actions/eventbudget";
import {
  DEFAULT_RESERVE_PERCENT,
  SIMULATION_COUNTS,
  computeBudgetTotals,
  simulateParticipants,
  type ComponentKind,
} from "@/lib/eventbudget/calc";
import type { EventBudgetTemplate } from "@/lib/eventbudget/templates";
import type { EventBudgetView } from "@/lib/eventbudget/store";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { SimulationChart } from "@/components/eventbudget/simulation-chart";

type Row = {
  key: string;
  name: string;
  kind: ComponentKind;
  amount: string;
};

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `row-${Math.random().toString(36).slice(2)}`;

const digits = (value: string) => value.replace(/[^\d]/g, "").slice(0, 12);
const toNumber = (value: string) => (value ? Number(value) : 0);

function rowsFromBudget(budget: EventBudgetView | null): Row[] {
  if (!budget) {
    return [{ key: newKey(), name: "Konsumsi peserta", kind: "per_person", amount: "25000" }];
  }
  if (budget.components.length === 0) {
    return [{ key: newKey(), name: "", kind: "per_person", amount: "" }];
  }
  return budget.components.map((component) => ({
    key: newKey(),
    name: component.name,
    kind: component.kind,
    amount: String(component.amount),
  }));
}

export function EventBudgetEditor({
  budget,
  templates,
}: {
  budget: EventBudgetView | null;
  templates: EventBudgetTemplate[];
}) {
  const router = useRouter();
  const fieldId = useId();
  const [state, formAction, pending] = useActionState<EventBudgetFormState, FormData>(
    saveEventBudgetAction,
    null,
  );

  const [name, setName] = useState(budget?.name ?? "");
  const [eventType, setEventType] = useState(budget?.eventType ?? "");
  const [participants, setParticipants] = useState(String(budget?.participants ?? 100));
  const [reservePercent, setReservePercent] = useState(
    String(budget?.reservePercent ?? DEFAULT_RESERVE_PERCENT),
  );
  const [rows, setRows] = useState<Row[]>(() => rowsFromBudget(budget));

  useEffect(() => {
    if (state?.saved) {
      router.push("/anggaran-acara");
      router.refresh();
    }
  }, [state, router]);

  const components = useMemo(
    () =>
      rows
        .filter((row) => row.name.trim().length > 0)
        .map((row) => ({ name: row.name.trim(), kind: row.kind, amount: toNumber(row.amount) })),
    [rows],
  );

  const participantsNumber = toNumber(participants);
  const reserveNumber = toNumber(reservePercent);
  const totals = useMemo(
    () =>
      computeBudgetTotals({
        participants: participantsNumber,
        reservePercent: reserveNumber,
        components,
      }),
    [participantsNumber, reserveNumber, components],
  );
  const simulation = useMemo(
    () => simulateParticipants(components, reserveNumber),
    [components, reserveNumber],
  );

  function applyTemplate(template: EventBudgetTemplate) {
    setName(template.name);
    setEventType(template.eventType);
    setParticipants(String(template.participants));
    setReservePercent(String(template.reservePercent));
    setRows(
      template.components.map((component) => ({
        key: newKey(),
        name: component.name,
        kind: component.kind,
        amount: String(component.amount),
      })),
    );
  }

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  const fieldError = (key: string) => state?.fieldErrors?.[key];

  return (
    <form action={formAction} className="space-y-4">
      {budget ? <input type="hidden" name="id" value={budget.id} /> : null}
      <input
        type="hidden"
        name="components"
        value={JSON.stringify(
          rows.map((row) => ({
            name: row.name,
            kind: row.kind,
            amount: toNumber(row.amount),
          })),
        )}
      />

      {!budget && templates.length > 0 ? (
        <section className="card p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Mulai dari template (bisa diedit)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {templates.map((template) => (
              <Button
                key={template.id}
                type="button"
                variant="outline"
                size="md"
                onClick={() => applyTemplate(template)}
              >
                {template.label}
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card space-y-3 p-4">
        <Field label="Nama acara" htmlFor={`${fieldId}-name`} error={fieldError("name")}>
          <Input
            id={`${fieldId}-name`}
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Seminar Karier Bisdig"
            maxLength={80}
            required
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Jenis acara" htmlFor={`${fieldId}-type`} error={fieldError("eventType")}>
            <Input
              id={`${fieldId}-type`}
              name="eventType"
              value={eventType}
              onChange={(event) => setEventType(event.target.value)}
              placeholder="Seminar"
              maxLength={60}
              required
            />
          </Field>
          <Field label="Jumlah peserta" htmlFor={`${fieldId}-participants`} error={fieldError("participants")}>
            <Input
              id={`${fieldId}-participants`}
              name="participants"
              inputMode="numeric"
              value={participants}
              onChange={(event) => setParticipants(digits(event.target.value))}
              placeholder="100"
              required
            />
          </Field>
        </div>

        <Field
          label="Dana cadangan (%)"
          htmlFor={`${fieldId}-reserve`}
          hint="Default 10% dari subtotal untuk biaya tak terduga."
          error={fieldError("reservePercent")}
        >
          <Input
            id={`${fieldId}-reserve`}
            name="reservePercent"
            inputMode="numeric"
            value={reservePercent}
            onChange={(event) => setReservePercent(digits(event.target.value))}
            placeholder="10"
            required
          />
        </Field>
      </section>

      <section className="card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Komponen biaya</h2>
          <span className="text-[11px] text-muted">{components.length} komponen</span>
        </div>
        {fieldError("components") ? <p className="text-xs text-danger">{fieldError("components")}</p> : null}

        <ul className="space-y-3">
          {rows.map((row, index) => (
            <li key={row.key} className="space-y-2 rounded-xl border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-muted">Komponen {index + 1}</span>
                <button
                  type="button"
                  onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                  disabled={rows.length === 1}
                  aria-label={`Hapus komponen ${row.name || index + 1}`}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-danger disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <Input
                value={row.name}
                onChange={(event) => updateRow(row.key, { name: event.target.value })}
                placeholder="Konsumsi peserta"
                aria-label={`Nama komponen ${index + 1}`}
                maxLength={60}
              />
              <div className="grid grid-cols-[1fr_1.2fr] gap-2">
                <select
                  value={row.kind}
                  onChange={(event) => updateRow(row.key, { kind: event.target.value as ComponentKind })}
                  aria-label={`Jenis biaya komponen ${index + 1}`}
                  className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
                >
                  <option value="per_person">Per orang</option>
                  <option value="fixed">Tetap</option>
                </select>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
                    Rp
                  </span>
                  <Input
                    inputMode="numeric"
                    value={row.amount}
                    onChange={(event) => updateRow(row.key, { amount: digits(event.target.value) })}
                    placeholder="25000"
                    aria-label={`Nominal komponen ${index + 1}`}
                    className="pl-10"
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted">
                {row.kind === "fixed"
                  ? "Sekali bayar, tidak dikali peserta."
                  : `${formatRupiah(toNumber(row.amount))} × ${participantsNumber || 0} peserta = ${formatRupiah(
                      toNumber(row.amount) * participantsNumber,
                    )}`}
              </p>
            </li>
          ))}
        </ul>

        <Button
          type="button"
          variant="outline"
          size="md"
          className="w-full"
          onClick={() =>
            setRows((current) => [...current, { key: newKey(), name: "", kind: "per_person", amount: "" }])
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Tambah komponen
        </Button>
      </section>

      <section className="card space-y-2 p-4">
        <h2 className="text-sm font-semibold text-ink">Ringkasan</h2>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Subtotal</dt>
            <dd className="money font-medium text-ink">{formatRupiah(totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Dana cadangan ({totals.reservePercent}%)</dt>
            <dd className="money font-medium text-ink">{formatRupiah(totals.reserveAmount)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-line pt-1.5">
            <dt className="font-semibold text-ink">Total</dt>
            <dd className="money text-base font-bold text-ink">{formatRupiah(totals.total)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Biaya per peserta</dt>
            <dd className="money font-medium text-ink">{formatRupiah(totals.perParticipant)}</dd>
          </div>
        </dl>
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand-strong dark:text-brand">
          Harga tiket minimum agar impas: <strong>{formatRupiah(totals.ticketPrice)}</strong> per orang
          {participantsNumber > 0 ? ` (${participantsNumber} peserta)` : " — isi jumlah peserta dulu"}.
        </p>
      </section>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">Simulasi peserta</h2>
          <p className="text-[11px] text-muted">
            Biaya tetap tidak berubah, biaya per orang ikut jumlah peserta. Cadangan {totals.reservePercent}%.
          </p>
        </div>
        <SimulationChart data={simulation} />
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1 pr-2 font-medium">Peserta</th>
                <th className="py-1 pr-2 font-medium">Total</th>
                <th className="py-1 pr-2 font-medium">Per orang</th>
                <th className="py-1 font-medium">Tiket min.</th>
              </tr>
            </thead>
            <tbody>
              {simulation.map((row) => (
                <tr key={row.participants} className="border-t border-line">
                  <td className="py-1.5 pr-2 text-ink">{row.participants}</td>
                  <td className="money py-1.5 pr-2 text-ink">{formatRupiah(row.total)}</td>
                  <td className="money py-1.5 pr-2 text-ink">{formatRupiah(row.perParticipant)}</td>
                  <td className="money py-1.5 text-ink">{formatRupiah(row.ticketPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-muted">
          Skenario tetap: {SIMULATION_COUNTS.join(" / ")} peserta.
        </p>
      </section>

      {state?.error ? (
        <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? "Menyimpan…" : budget ? "Simpan perubahan" : "Simpan anggaran"}
        </Button>
      </div>
    </form>
  );
}
