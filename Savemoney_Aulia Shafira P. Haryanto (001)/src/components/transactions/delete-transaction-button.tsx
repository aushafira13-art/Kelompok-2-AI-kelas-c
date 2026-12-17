"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { deleteTransactionAction } from "@/lib/actions/transactions";
import { cn } from "@/lib/utils";

export function DeleteTransactionButton({
  id,
  label,
}: {
  id: string;
  label: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteTransactionAction(id);
      if (!result.ok) {
        setError(result.error ?? "Gagal menghapus.");
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Hapus ${label}`}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {error ? (
        <span role="alert" className="max-w-32 text-[10px] font-medium text-danger">
          {error}
        </span>
      ) : (
        <span className="text-[11px] font-medium text-muted">Hapus?</span>
      )}
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        aria-label="Ya, hapus"
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-lg bg-danger text-white",
          pending && "opacity-60",
        )}
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Check className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={pending}
        aria-label="Batal hapus"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
