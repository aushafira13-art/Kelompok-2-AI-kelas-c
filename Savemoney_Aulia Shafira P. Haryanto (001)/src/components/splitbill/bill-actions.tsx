"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { recordDebtPaymentAction } from "@/lib/actions/debts";
import { deleteSplitBillAction } from "@/lib/actions/splitbill";
import { buttonClasses } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";

export function RecordPaymentButton({
  debtId,
  remaining,
  label = "Catat bayar",
}: {
  debtId: string;
  remaining: number;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(remaining));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink hover:bg-surface-2"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" /> {label}
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-xl bg-surface-2 p-3">
      <div className="flex gap-2">
        <input
          value={amount}
          onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
          inputMode="numeric"
          aria-label="Nominal pembayaran"
          className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
        />
        <button
          type="button"
          onClick={() => setAmount(String(remaining))}
          className="shrink-0 rounded-lg border border-line px-2 text-[11px] font-semibold text-muted"
        >
          Lunas
        </button>
      </div>
      <input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Catatan (opsional)"
        aria-label="Catatan pembayaran"
        className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
      />
      {error ? (
        <p role="alert" className="text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            const value = Number(amount);
            if (!value) {
              setError("Isi nominal dulu.");
              return;
            }
            setError(null);
            startTransition(async () => {
              const result = await recordDebtPaymentAction(debtId, value, note);
              if (!result.ok) {
                setError(result.error ?? "Gagal mencatat pembayaran.");
                return;
              }
              setOpen(false);
              setNote("");
              router.refresh();
            });
          }}
          className={buttonClasses({ size: "sm", className: "flex-1" })}
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
          Simpan {formatRupiah(Number(amount) || 0)}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={buttonClasses({ variant: "ghost", size: "sm" })}
        >
          Batal
        </button>
      </div>
    </div>
  );
}

export function DeleteBillButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Hapus tagihan ${title}`}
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
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await deleteSplitBillAction(id);
            if (!result.ok) {
              setError(result.error ?? "Gagal menghapus.");
              return;
            }
            router.push("/split-bill");
          });
        }}
        className="flex h-9 items-center gap-1 rounded-lg bg-danger px-2 text-[11px] font-semibold text-white"
      >
        {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Check className="h-3 w-3" aria-hidden="true" />}
        Hapus
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        aria-label="Batal hapus"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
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
