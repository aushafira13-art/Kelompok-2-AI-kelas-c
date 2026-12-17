"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Eye, EyeOff, Pencil, Plus, X } from "lucide-react";
import {
  createCategoryAction,
  toggleCategoryAction,
  updateCategoryAction,
} from "@/lib/actions/settings";
import type { CategoryWithCount } from "@/lib/queries/transactions";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function SubmitButton({ label, icon }: { label: string; icon?: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClasses({ size: "sm" })}>
      {pending ? "Menyimpan…" : label}
      {icon}
    </button>
  );
}

function CategoryEditForm({ category, onDone }: { category: CategoryWithCount; onDone: () => void }) {
  const [state, formAction] = useActionState(updateCategoryAction, null);
  const errorFor = (field: string) => state?.fieldErrors?.[field];

  return (
    <form action={formAction} className="mt-2 space-y-2 rounded-xl bg-surface-2 p-3">
      <input type="hidden" name="id" value={category.id} />
      <div className="grid grid-cols-[3.5rem_1fr] gap-2">
        <Field label="Ikon" htmlFor={`icon-${category.id}`} error={errorFor("icon")}>
          <Input
            id={`icon-${category.id}`}
            name="icon"
            defaultValue={category.icon}
            maxLength={4}
            className="h-10 text-center text-base"
          />
        </Field>
        <Field label="Nama" htmlFor={`name-${category.id}`} error={errorFor("name")}>
          <Input
            id={`name-${category.id}`}
            name="name"
            defaultValue={category.name}
            maxLength={40}
            className="h-10"
          />
        </Field>
      </div>
      <div className="flex items-end gap-2">
        <Field label="Warna" htmlFor={`color-${category.id}`} className="flex-1" error={errorFor("color")}>
          <input
            id={`color-${category.id}`}
            name="color"
            type="color"
            defaultValue={category.color}
            className="h-10 w-full rounded-xl border border-line bg-surface px-1"
          />
        </Field>
        <button type="button" onClick={onDone} className={buttonClasses({ variant: "ghost", size: "sm" })}>
          Batal
        </button>
        <SubmitButton label="Simpan" />
      </div>
      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.saved ? (
        <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
          Kategori diperbarui.
        </p>
      ) : null}
    </form>
  );
}

export function CategoryManager({ categories }: { categories: CategoryWithCount[] }) {
  const [state, formAction] = useActionState(createCategoryAction, null);
  const [editing, setEditing] = useState<string | null>(null);
  const errorFor = (field: string) => state?.fieldErrors?.[field];

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-line">
        {categories.map((category) => (
          <li key={category.id} className="py-2.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                style={{ backgroundColor: `${category.color}1a` }}
              >
                {category.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "truncate text-sm font-semibold",
                    category.isArchived ? "text-muted line-through" : "text-ink",
                  )}
                >
                  {category.name}
                </p>
                <p className="text-[11px] text-muted">
                  {category.transactionCount} transaksi
                  {category.isArchived ? " · disembunyikan" : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditing(editing === category.id ? null : category.id)}
                aria-label={`Ubah kategori ${category.name}`}
                aria-expanded={editing === category.id}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
              >
                {editing === category.id ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <form action={toggleCategoryAction}>
                <input type="hidden" name="id" value={category.id} />
                <input type="hidden" name="archived" value={category.isArchived ? "false" : "true"} />
                <button
                  type="submit"
                  aria-label={
                    category.isArchived
                      ? `Tampilkan kategori ${category.name}`
                      : `Sembunyikan kategori ${category.name}`
                  }
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg",
                    category.isArchived
                      ? "text-muted hover:bg-surface-2 hover:text-ink"
                      : "text-muted hover:bg-surface-2 hover:text-ink",
                  )}
                >
                  {category.isArchived ? (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </form>
            </div>

            {editing === category.id ? (
              <CategoryEditForm category={category} onDone={() => setEditing(null)} />
            ) : null}
          </li>
        ))}
      </ul>

      <form action={formAction} className="space-y-2 rounded-xl border border-dashed border-line p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Kategori baru
        </p>
        <div className="grid grid-cols-[3.5rem_1fr] gap-2">
          <Field label="Ikon" htmlFor="new-icon" error={errorFor("icon")}>
            <Input
              id="new-icon"
              name="icon"
              defaultValue="🛒"
              maxLength={4}
              className="h-10 text-center text-base"
            />
          </Field>
          <Field label="Nama" htmlFor="new-name" error={errorFor("name")}>
            <Input id="new-name" name="name" placeholder="Jajan kampus" maxLength={40} className="h-10" />
          </Field>
        </div>
        <div className="flex items-end gap-2">
          <Field label="Warna" htmlFor="new-color" className="flex-1" error={errorFor("color")}>
            <input
              id="new-color"
              name="color"
              type="color"
              defaultValue="#0f9d76"
              className="h-10 w-full rounded-xl border border-line bg-surface px-1"
            />
          </Field>
          <SubmitButton label="Tambah" />
        </div>
        {state?.error ? (
          <p role="alert" className="text-xs font-medium text-danger">
            {state.error}
          </p>
        ) : null}
        {state?.saved ? (
          <p role="status" className="flex items-center gap-1 text-xs font-medium text-brand-strong dark:text-brand">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Kategori ditambahkan.
          </p>
        ) : null}
      </form>

      <p className="text-[11px] leading-relaxed text-muted">
        Kategori yang disembunyikan tidak muncul di form pencatatan, tapi riwayat lamanya tetap utuh.
      </p>
      <Badge tone="neutral">Total {categories.length} kategori</Badge>
    </div>
  );
}
