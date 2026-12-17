"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { createDebtAction, deleteDebtAction } from "@/lib/actions/debts";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type ContactOption = { id: string; name: string };

export function DebtForm({ contacts }: { contacts: ContactOption[] }) {
  const [state, formAction, pending] = useActionState(createDebtAction, null);
  const [direction, setDirection] = useState<"owed_to_me" | "i_owe">("owed_to_me");
  const [contactId, setContactId] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");

  const errorFor = (field: string) => state?.fieldErrors?.[field];

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="direction" value={direction} />
      <input type="hidden" name="contactId" value={contactId} />
      <input type="hidden" name="contactName" value={name} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setDirection("owed_to_me")}
          aria-pressed={direction === "owed_to_me"}
          className={cn(
            "min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold",
            direction === "owed_to_me"
              ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
              : "border-line text-muted",
          )}
        >
          Dia utang ke aku
        </button>
        <button
          type="button"
          onClick={() => setDirection("i_owe")}
          aria-pressed={direction === "i_owe"}
          className={cn(
            "min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold",
            direction === "i_owe"
              ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
              : "border-line text-muted",
          )}
        >
          Aku utang ke dia
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Nama orang" htmlFor="contactName" error={errorFor("contactName")}>
          {contacts.length > 0 ? (
            <div className="space-y-1.5">
              <select
                id="contactName"
                value={contactId}
                onChange={(event) => {
                  setContactId(event.target.value);
                  const contact = contacts.find((row) => row.id === event.target.value);
                  setName(contact?.name ?? "");
                }}
                className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink"
                aria-label="Pilih dari kontak"
              >
                <option value="">Tulis nama sendiri</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name}
                  </option>
                ))}
              </select>
              {!contactId ? (
                <Input
                  id="contactName"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Nama orang"
                  required
                />
              ) : null}
            </div>
          ) : (
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nama orang" required />
          )}
        </Field>
        <Field label="Nominal" htmlFor="amount" error={errorFor("amount")}>
          <Input
            id="amount"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            placeholder="50000"
            required
          />
        </Field>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Keterangan (opsional)" htmlFor="description" error={errorFor("description")}>
          <Input id="description" name="description" placeholder="Tiket konser" />
        </Field>
        <Field label="Jatuh tempo (opsional)" htmlFor="dueDate" error={errorFor("dueDate")}>
          <Input id="dueDate" name="dueDate" type="date" />
        </Field>
      </div>

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.saved ? (
        <p role="status" className="flex items-center gap-1 text-xs font-medium text-brand-strong dark:text-brand">
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Catatan tersimpan.
        </p>
      ) : null}

      <button type="submit" disabled={pending} className={buttonClasses({ size: "md", className: "w-full" })}>
        {pending ? "Menyimpan…" : "Simpan catatan"}
      </button>
    </form>
  );
}

export function DeleteDebtButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Hapus catatan ${label}`}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await deleteDebtAction(id);
            router.refresh();
          })
        }
        className="flex h-8 items-center gap-1 rounded-lg bg-danger px-2 text-[10px] font-semibold text-white"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Check className="h-3 w-3" aria-hidden="true" />}
        Hapus
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        aria-label="Batal hapus"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
