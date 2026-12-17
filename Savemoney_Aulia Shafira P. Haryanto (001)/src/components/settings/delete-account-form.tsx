"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";

import { deleteAccountAction, type DeleteAccountState } from "@/lib/actions/account";

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState<DeleteAccountState, FormData>(
    deleteAccountAction,
    null,
  );

  return (
    <form action={formAction} className="mt-3 space-y-2 rounded-xl border border-danger/30 bg-danger/5 p-3">
      <p className="text-xs font-semibold text-danger">Hapus akun</p>
      <p className="text-[11px] leading-relaxed text-muted">
        Semua transaksi, anggaran, catatan usaha, split bill, dan langgananmu ikut terhapus permanen
        dan tidak bisa dikembalikan. Unduh ekspor dulu bila perlu arsip.
      </p>
      <label className="block text-[11px] font-medium text-ink">
        Kata sandi
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink"
        />
      </label>
      <label className="block text-[11px] font-medium text-ink">
        Ketik <span className="font-mono font-bold">HAPUS</span> untuk konfirmasi
        <input
          type="text"
          name="confirm"
          autoComplete="off"
          required
          className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink"
        />
      </label>
      {state?.error ? (
        <p role="alert" className="text-[11px] font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-danger/40 text-xs font-semibold text-danger disabled:opacity-60"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {pending ? "Menghapus…" : "Hapus akun permanen"}
      </button>
    </form>
  );
}
