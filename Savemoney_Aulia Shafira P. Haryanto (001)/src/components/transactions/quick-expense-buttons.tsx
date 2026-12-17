"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { quickAddExpenseAction } from "@/lib/actions/transactions";
import { formatRupiah } from "@/lib/utils";
import { cn } from "@/lib/utils";

const PRESETS = [2_000, 5_000, 10_000, 20_000];

export function QuickExpenseButtons() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [activeAmount, setActiveAmount] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function add(amount: number) {
    setError(null);
    setMessage(null);
    setActiveAmount(amount);
    startTransition(async () => {
      const result = await quickAddExpenseAction(amount);
      setActiveAmount(null);
      if (!result.ok) {
        setError(result.error ?? "Gagal mencatat.");
        return;
      }
      setMessage(`${formatRupiah(amount)} tercatat hari ini.`);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="grid grid-cols-4 gap-1.5">
        {PRESETS.map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => add(amount)}
            disabled={pending}
            className={cn(
              "flex h-10 items-center justify-center rounded-xl border border-line bg-surface text-xs font-semibold text-ink transition-colors hover:bg-surface-2",
              activeAmount === amount && "border-brand bg-brand-soft text-brand-strong dark:text-brand",
              pending && activeAmount !== amount && "opacity-60",
            )}
          >
            {activeAmount === amount ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              formatRupiah(amount, { withSymbol: false })
            )}
          </button>
        ))}
      </div>

      {message ? (
        <p role="status" className="mt-2 flex items-center gap-1 text-[11px] font-medium text-brand-strong dark:text-brand">
          <Check className="h-3 w-3" aria-hidden="true" />
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
