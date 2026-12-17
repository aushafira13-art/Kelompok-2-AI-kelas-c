"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pencil, Phone, Plus, Trash2, X } from "lucide-react";
import {
  createContactAction,
  deleteContactAction,
  updateContactAction,
  type ContactFormState,
} from "@/lib/actions/contacts";
import type { ContactRow } from "@/lib/queries/splitbill";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

function prettyPhone(phone: string | null) {
  if (!phone) return null;
  if (phone.startsWith("62")) return `+${phone}`;
  return phone;
}

function ContactFields({
  state,
  contact,
  onDone,
}: {
  state: ContactFormState;
  contact?: ContactRow;
  onDone?: () => void;
}) {
  const errorFor = (field: string) => state?.fieldErrors?.[field];
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Nama" htmlFor={`name-${contact?.id ?? "baru"}`} error={errorFor("name")}>
          <Input
            id={`name-${contact?.id ?? "baru"}`}
            name="name"
            defaultValue={contact?.name ?? ""}
            placeholder="Dinda"
            required
            autoComplete="off"
          />
        </Field>
        <Field
          label="Nomor WhatsApp (opsional)"
          htmlFor={`phone-${contact?.id ?? "baru"}`}
          hint="Dipakai untuk tombol kirim tagihan."
          error={errorFor("phone")}
        >
          <Input
            id={`phone-${contact?.id ?? "baru"}`}
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={contact?.phone ?? ""}
            placeholder="0812 3456 7890"
            autoComplete="off"
          />
        </Field>
      </div>
      <Field label="Catatan (opsional)" htmlFor={`note-${contact?.id ?? "baru"}`} error={errorFor("note")}>
        <Input
          id={`note-${contact?.id ?? "baru"}`}
          name="note"
          defaultValue={contact?.note ?? ""}
          placeholder="Teman kampus, anak Bisdig"
          autoComplete="off"
        />
      </Field>
      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.saved ? (
        <p role="status" className="flex items-center gap-1 text-xs font-medium text-brand-strong dark:text-brand">
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Tersimpan.
        </p>
      ) : null}
      {onDone ? (
        <button type="button" onClick={onDone} className={buttonClasses({ variant: "ghost", size: "sm" })}>
          Tutup
        </button>
      ) : null}
    </>
  );
}

function EditContactForm({ contact, onDone }: { contact: ContactRow; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(updateContactAction, null);
  return (
    <form action={formAction} className="mt-2 space-y-2 rounded-xl bg-surface-2 p-3">
      <input type="hidden" name="id" value={contact.id} />
      <ContactFields state={state} contact={contact} onDone={onDone} />
      <button type="submit" disabled={pending} className={buttonClasses({ size: "sm" })}>
        {pending ? "Menyimpan…" : "Simpan perubahan"}
      </button>
    </form>
  );
}

function DeleteContactButton({ contact }: { contact: ContactRow }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Hapus kontak ${contact.name}`}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await deleteContactAction(contact.id);
            if (!result.ok) {
              setError(result.error ?? "Gagal menghapus.");
              return;
            }
            router.refresh();
          });
        }}
        disabled={pending}
        className="flex h-9 items-center gap-1 rounded-lg bg-danger px-2 text-[11px] font-semibold text-white"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Check className="h-3 w-3" aria-hidden="true" />}
        Hapus
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
        aria-label="Batal hapus"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      {error ? (
        <span role="alert" className="text-[10px] font-medium text-danger">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function ContactManager({ contacts }: { contacts: ContactRow[] }) {
  const [state, formAction, pending] = useActionState(createContactAction, null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(contacts.length === 0);

  return (
    <div className="space-y-3">
      {open ? (
        <form action={formAction} className="space-y-2 rounded-2xl border border-line bg-surface p-4">
          <ContactFields state={state} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={buttonClasses({ size: "md", className: "flex-1" })}>
              {pending ? "Menyimpan…" : "Tambah kontak"}
            </button>
            {contacts.length > 0 ? (
              <button type="button" onClick={() => setOpen(false)} className={buttonClasses({ variant: "outline", size: "md" })}>
                Batal
              </button>
            ) : null}
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={buttonClasses({ size: "sm", className: "w-full sm:w-auto" })}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Tambah kontak
        </button>
      )}

      {contacts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          Belum ada kontak. Tambahkan teman yang sering ikut patungan.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {contacts.map((contact) => (
            <li key={contact.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{contact.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                    {contact.phone ? (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        {prettyPhone(contact.phone)}
                      </span>
                    ) : (
                      <span>Tanpa nomor WA</span>
                    )}
                    <span>· {contact.billCount} tagihan</span>
                    {contact.openDebt > 0 ? (
                      <span className="font-medium text-danger">· utang {formatRupiah(contact.openDebt)}</span>
                    ) : null}
                  </p>
                  {contact.note ? <p className="mt-1 text-[11px] text-muted">{contact.note}</p> : null}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingId(editingId === contact.id ? null : contact.id)}
                    aria-label={`Ubah kontak ${contact.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <DeleteContactButton contact={contact} />
                </div>
              </div>
              {editingId === contact.id ? (
                <EditContactForm contact={contact} onDone={() => setEditingId(null)} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
