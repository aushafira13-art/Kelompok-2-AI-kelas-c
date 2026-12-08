"use client";

import { useActionState, useState } from "react";
import { Check, Loader2, Store, GraduationCap } from "lucide-react";
import { updateModeAction, type BusinessActionResult } from "@/lib/actions/business";
import { BUSINESS_TYPE_OPTIONS } from "@/lib/business/templates";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ModeForm({
  mode,
  businessType,
  showPersonalTools,
}: {
  mode: string;
  businessType: string;
  showPersonalTools: boolean;
}) {
  const [state, formAction, pending] = useActionState<BusinessActionResult | null, FormData>(
    updateModeAction,
    null,
  );
  const [selectedMode, setSelectedMode] = useState(mode === "pedagang" ? "pedagang" : "mahasiswa");
  const [selectedType, setSelectedType] = useState(businessType);
  const [personal, setPersonal] = useState(showPersonalTools);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="mode" value={selectedMode} />
      <input type="hidden" name="businessType" value={selectedType} />
      <input type="hidden" name="showPersonalTools" value={personal ? "true" : "false"} />

      <div className="grid gap-2 sm:grid-cols-2">
        {[
          {
            value: "mahasiswa",
            title: "Mahasiswa",
            desc: "Uang saku, pengeluaran harian, split bill.",
            icon: GraduationCap,
          },
          {
            value: "pedagang",
            title: "Pedagang / UMKM",
            desc: "Kasir, stok, pelanggan, laporan usaha.",
            icon: Store,
          },
        ].map((option) => {
          const active = selectedMode === option.value;
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setSelectedMode(option.value)}
              aria-pressed={active}
              className={cn(
                "flex min-h-[76px] items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                active ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-surface-2",
              )}
            >
              <Icon
                className={cn("mt-0.5 h-5 w-5 shrink-0", active ? "text-brand-strong dark:text-brand" : "text-muted")}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{option.title}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{option.desc}</span>
              </span>
              {active ? <Check className="ml-auto h-4 w-4 text-brand-strong dark:text-brand" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      <div>
        <p className="text-sm font-medium text-ink">Jenis usaha</p>
        <p className="mt-0.5 text-[11px] text-muted">
          Hanya mengubah istilah dan fitur yang tampil. Data tetap satu tempat, bisa diganti kapan saja.
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {BUSINESS_TYPE_OPTIONS.map((option) => {
            const active = selectedType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelectedType(option.value)}
                aria-pressed={active}
                className={cn(
                  "min-h-[56px] rounded-xl border px-3 py-2 text-left transition-colors",
                  active ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-surface-2",
                )}
              >
                <span className="block text-sm font-semibold text-ink">{option.label}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{option.tagline}</span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">Tampilkan fitur personal</span>
          <span className="block text-[11px] leading-relaxed text-muted">
            Prediksi uang saku, split bill, utang-piutang, dan catatan transaksi pribadi.
          </span>
        </span>
        <input
          type="checkbox"
          checked={personal}
          onChange={(event) => setPersonal(event.target.checked)}
          className="h-5 w-5 shrink-0 accent-[var(--brand)]"
        />
      </label>

      {state?.error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {state.error}
        </p>
      ) : null}
      {state?.ok && state.message ? (
        <p role="status" className="text-xs font-medium text-brand-strong dark:text-brand">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Simpan mode
      </Button>
    </form>
  );
}
