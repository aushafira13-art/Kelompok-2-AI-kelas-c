"use client";

import { useActionState, useMemo, useState } from "react";
import { Check, Plus, Trash2, Users } from "lucide-react";
import { createSplitBillAction } from "@/lib/actions/splitbill";
import { computeSplit } from "@/lib/splitbill/calc";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah, initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

type ContactOption = { id: string; name: string; phone: string | null };

type ParticipantDraft = {
  key: string;
  contactId: string | null;
  name: string;
  isHost: boolean;
};

type ItemDraft = {
  key: string;
  name: string;
  amount: string;
  participantKeys: string[];
};

function digitsToNumber(value: string): number {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

export function SplitBillForm({
  contacts,
  hostName,
  defaultDate,
}: {
  contacts: ContactOption[];
  hostName: string;
  defaultDate: string;
}) {
  const [state, formAction, pending] = useActionState(createSplitBillAction, null);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [mode, setMode] = useState<"equal" | "items">("equal");
  const [total, setTotal] = useState("");
  const [taxPercent, setTaxPercent] = useState("");
  const [servicePercent, setServicePercent] = useState("");
  const [participants, setParticipants] = useState<ParticipantDraft[]>([
    { key: "host", contactId: null, name: hostName, isHost: true },
  ]);
  const [items, setItems] = useState<ItemDraft[]>([]);
  const [newName, setNewName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const errorFor = (field: string) => state?.fieldErrors?.[field];

  const preview = useMemo(
    () =>
      computeSplit({
        mode,
        participants: participants.map((participant) => ({ key: participant.key, name: participant.name })),
        total: digitsToNumber(total),
        taxPercent: Number(taxPercent) || 0,
        servicePercent: Number(servicePercent) || 0,
        items: items.map((item) => ({
          name: item.name || "Item",
          amount: digitsToNumber(item.amount),
          participantKeys: item.participantKeys,
        })),
      }),
    [mode, participants, total, taxPercent, servicePercent, items],
  );

  function addParticipant(name: string, contactId: string | null) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (participants.some((participant) => participant.name.toLowerCase() === trimmed.toLowerCase())) {
      setFormError(`${trimmed} sudah ada di daftar peserta.`);
      return;
    }
    setFormError(null);
    setParticipants((current) => [
      ...current,
      { key: crypto.randomUUID(), contactId, name: trimmed, isHost: false },
    ]);
    setNewName("");
  }

  function addContact(contact: ContactOption) {
    addParticipant(contact.name, contact.id);
  }

  function removeParticipant(key: string) {
    setParticipants((current) => current.filter((participant) => participant.key !== key));
    setItems((current) =>
      current.map((item) => ({
        ...item,
        participantKeys: item.participantKeys.filter((participantKey) => participantKey !== key),
      })),
    );
  }

  function toggleHost(key: string) {
    setParticipants((current) =>
      current.map((participant) => ({ ...participant, isHost: participant.key === key })),
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        name: "",
        amount: "",
        participantKeys: participants.map((participant) => participant.key),
      },
    ]);
  }

  function toggleItemParticipant(itemKey: string, participantKey: string) {
    setItems((current) =>
      current.map((item) =>
        item.key === itemKey
          ? {
              ...item,
              participantKeys: item.participantKeys.includes(participantKey)
                ? item.participantKeys.filter((key) => key !== participantKey)
                : [...item.participantKeys, participantKey],
            }
          : item,
      ),
    );
  }

  const payload = {
    title,
    date,
    mode,
    total: digitsToNumber(total),
    taxPercent: Number(taxPercent) || 0,
    servicePercent: Number(servicePercent) || 0,
    note: "",
    participants: participants.map((participant) => ({
      contactId: participant.contactId,
      name: participant.name,
      isHost: participant.isHost,
    })),
    items:
      mode === "items"
        ? items.map((item) => ({
            name: item.name,
            amount: digitsToNumber(item.amount),
            participantIndexes: item.participantKeys
              .map((key) => participants.findIndex((participant) => participant.key === key))
              .filter((index) => index >= 0),
          }))
        : [],
  };

  const unusedContacts = contacts.filter(
    (contact) => !participants.some((participant) => participant.contactId === contact.id),
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />

      <section className="card space-y-3 p-4 sm:p-5">
        <Field label="Nama acara" htmlFor="title" error={errorFor("title") ?? errorFor("title.0")}>
          <Input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Makan malam di Sate Pak Kumis"
            maxLength={80}
            required
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Tanggal" htmlFor="date" error={errorFor("date")}>
            <Input id="date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
          <Field label="Pajak (%)" htmlFor="tax" hint="Dari subtotal.">
            <Input
              id="tax"
              inputMode="decimal"
              value={taxPercent}
              onChange={(event) => setTaxPercent(event.target.value.replace(/[^\d.]/g, ""))}
              placeholder="10"
            />
          </Field>
          <Field label="Service (%)" htmlFor="service" hint="Dari subtotal.">
            <Input
              id="service"
              inputMode="decimal"
              value={servicePercent}
              onChange={(event) => setServicePercent(event.target.value.replace(/[^\d.]/g, ""))}
              placeholder="5"
            />
          </Field>
        </div>
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Peserta</h2>
          <span className="text-[11px] text-muted">{participants.length} orang</span>
        </div>

        <ul className="space-y-2">
          {participants.map((participant) => (
            <li key={participant.key} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-strong dark:text-brand">
                {initials(participant.name) || "?"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {participant.name}
                  {participant.key === "host" ? <span className="ml-1 text-[11px] text-muted">(kamu)</span> : null}
                </p>
                <p className="text-[11px] text-muted">
                  {formatRupiah(preview.participants.find((row) => row.key === participant.key)?.amount ?? 0)}
                </p>
              </div>
              <label className="flex items-center gap-1 text-[11px] text-muted">
                <input
                  type="radio"
                  name="host"
                  checked={participant.isHost}
                  onChange={() => toggleHost(participant.key)}
                  className="h-4 w-4 accent-[var(--color-brand)]"
                />
                Bayar dulu
              </label>
              {participants.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeParticipant(participant.key)}
                  aria-label={`Hapus ${participant.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <Input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Nama peserta baru"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addParticipant(newName, null);
              }
            }}
          />
          <button
            type="button"
            onClick={() => addParticipant(newName, null)}
            className={buttonClasses({ variant: "outline", size: "md" })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah
          </button>
        </div>

        {unusedContacts.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {unusedContacts.map((contact) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => addContact(contact)}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {contact.name}
              </button>
            ))}
          </div>
        ) : null}
        {errorFor("participants") ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {errorFor("participants")}
          </p>
        ) : null}
      </section>

      <section className="card space-y-3 p-4 sm:p-5">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("equal")}
            className={cn(
              "min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold",
              mode === "equal" ? "border-brand bg-brand-soft text-brand-strong dark:text-brand" : "border-line text-muted",
            )}
          >
            Bagi rata
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("items");
              if (items.length === 0) addItem();
            }}
            className={cn(
              "min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold",
              mode === "items" ? "border-brand bg-brand-soft text-brand-strong dark:text-brand" : "border-line text-muted",
            )}
          >
            Per item
          </button>
        </div>

        {mode === "equal" ? (
          <Field label="Total tagihan" htmlFor="total" hint="Sebelum pajak dan service." error={errorFor("total")}>
            <Input
              id="total"
              inputMode="numeric"
              value={total}
              onChange={(event) => setTotal(event.target.value.replace(/[^\d]/g, ""))}
              placeholder="230000"
            />
          </Field>
        ) : (
          <div className="space-y-2">
            {items.map((item, index) => (
              <div key={item.key} className="rounded-xl border border-line p-3">
                <div className="flex gap-2">
                  <Input
                    value={item.name}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((row) => (row.key === item.key ? { ...row, name: event.target.value } : row)),
                      )
                    }
                    placeholder={`Item ${index + 1}, mis. Nasi goreng`}
                    aria-label={`Nama item ${index + 1}`}
                  />
                  <Input
                    value={item.amount}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((row) =>
                          row.key === item.key ? { ...row, amount: event.target.value.replace(/[^\d]/g, "") } : row,
                        ),
                      )
                    }
                    inputMode="numeric"
                    placeholder="45000"
                    aria-label={`Nominal item ${index + 1}`}
                    className="w-28"
                  />
                  <button
                    type="button"
                    onClick={() => setItems((current) => current.filter((row) => row.key !== item.key))}
                    aria-label={`Hapus item ${index + 1}`}
                    className="flex h-12 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {participants.map((participant) => {
                    const active = item.participantKeys.includes(participant.key);
                    return (
                      <button
                        key={participant.key}
                        type="button"
                        onClick={() => toggleItemParticipant(item.key, participant.key)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold",
                          active ? "bg-brand-soft text-brand-strong dark:text-brand" : "bg-surface-2 text-muted",
                        )}
                      >
                        {active ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        {participant.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <button type="button" onClick={addItem} className={buttonClasses({ variant: "outline", size: "sm" })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah item
            </button>
            {errorFor("items") ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errorFor("items")}
              </p>
            ) : null}
          </div>
        )}
      </section>

      <section className="card space-y-2 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">Perkiraan pembagian</h2>
        <ul className="space-y-1.5">
          {preview.participants.map((participant) => (
            <li key={participant.key} className="flex items-center justify-between text-sm">
              <span className="text-muted">{participant.name}</span>
              <span className="money font-semibold text-ink">{formatRupiah(participant.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-line pt-2 text-sm">
          <span className="text-muted">
            Subtotal {formatRupiah(preview.subtotal)} · pajak {formatRupiah(preview.taxAmount)} · service{" "}
            {formatRupiah(preview.serviceAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between text-base font-bold text-ink">
          <span>Total</span>
          <span className="money">{formatRupiah(preview.totalAmount)}</span>
        </div>
        {preview.warnings.length > 0 ? (
          <ul className="space-y-1 text-[11px] text-muted">
            {preview.warnings.map((warning) => (
              <li key={warning}>• {warning}</li>
            ))}
          </ul>
        ) : null}
      </section>

      {state?.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {formError ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {formError}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className={buttonClasses({ size: "lg", className: "w-full" })}>
        {pending ? "Menyimpan…" : "Simpan tagihan"}
      </button>
    </form>
  );
}
