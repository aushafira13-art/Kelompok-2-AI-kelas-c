"use client";

import { Trash2 } from "lucide-react";
import { deleteEventBudgetAction } from "@/lib/actions/eventbudget";

export function DeleteBudgetButton({ id, name }: { id: string; name: string }) {
  return (
    <form
      action={deleteEventBudgetAction}
      onSubmit={(event) => {
        if (!window.confirm(`Hapus anggaran "${name}"? Tindakan ini tidak bisa dibatalkan.`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="flex h-11 w-11 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-danger"
        aria-label={`Hapus anggaran ${name}`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
