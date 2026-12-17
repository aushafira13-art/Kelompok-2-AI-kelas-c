"use client";

import { useActionState, useState } from "react";
import { AlertCircle, GraduationCap, Loader2, Store, Wallet } from "lucide-react";
import { saveOnboardingAction, type OnboardingFormState } from "@/lib/actions/onboarding";
import { BUSINESS_TYPE_OPTIONS } from "@/lib/business/templates";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const QUICK_AMOUNTS = [500_000, 1_000_000, 1_500_000, 2_000_000];

type Mode = "mahasiswa" | "pedagang";

function formatDigits(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

export function OnboardingForm({
  defaultIncome,
  defaultDay,
}: {
  defaultIncome: number;
  defaultDay: number;
}) {
  const [state, formAction, pending] = useActionState<OnboardingFormState, FormData>(saveOnboardingAction, null);
  const [mode, setMode] = useState<Mode>("mahasiswa");
  const [amount, setAmount] = useState(defaultIncome > 0 ? formatDigits(String(defaultIncome)) : "");

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="mode" value={mode} />

      {state?.error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <fieldset>
        <legend className="text-sm font-semibold text-ink">Kamu memakai Savemoney sebagai apa?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            { value: "mahasiswa" as const, label: "Mahasiswa", desc: "Atur uang saku", icon: GraduationCap },
            { value: "pedagang" as const, label: "Pedagang", desc: "Kelola usaha", icon: Store },
          ].map((option) => {
            const Icon = option.icon;
            const active = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(option.value)}
                className={cn(
                  "flex min-h-[84px] flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors",
                  active ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-surface-2",
                )}
              >
                <Icon
                  className={cn("h-5 w-5", active ? "text-brand-strong dark:text-brand" : "text-muted")}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-ink">{option.label}</span>
                <span className="text-[11px] text-muted">{option.desc}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {mode === "pedagang" ? (
        <div className="space-y-4">
          <Field label="Nama usaha" htmlFor="businessName" error={state?.fieldErrors?.businessName}>
            <Input id="businessName" name="businessName" placeholder="Warung Bu Sari" maxLength={80} />
          </Field>

          <Field
            label="Jenis usaha"
            htmlFor="businessType"
            hint="Menentukan istilah, kategori biaya, dan fitur yang tampil. Bisa diganti nanti."
            error={state?.fieldErrors?.businessType}
          >
            <select
              id="businessType"
              name="businessType"
              defaultValue="warung"
              className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
            >
              {BUSINESS_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} — {option.tagline}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex items-start gap-3 rounded-xl bg-surface-2/70 px-4 py-3 text-xs text-muted">
            <Store className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong dark:text-brand" aria-hidden="true" />
            <p>
              Uang saku tidak ditanya di mode pedagang. Kalau kamu juga mahasiswa, alat pribadi bisa
              dinyalakan lagi di Pengaturan.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <Field
              label="Uang saku per bulan"
              htmlFor="monthlyIncome"
              hint="Perkiraan total uang yang kamu terima tiap bulan, termasuk kiriman orang tua atau hasil usaha."
              error={state?.fieldErrors?.monthlyIncome}
            >
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                  Rp
                </span>
                <input
                  id="monthlyIncome"
                  name="monthlyIncome"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="1.500.000"
                  value={amount}
                  onChange={(event) => setAmount(formatDigits(event.target.value))}
                  className="money h-14 w-full rounded-xl border border-line bg-surface pl-11 pr-3.5 text-xl font-bold text-ink placeholder:text-muted/50 focus:border-brand focus:outline-none focus-visible:outline-2 focus-visible:outline-brand/40"
                  aria-invalid={state?.fieldErrors?.monthlyIncome ? true : undefined}
                />
              </div>
            </Field>

            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((value) => {
                const label = value >= 1_000_000 ? `${value / 1_000_000} jt` : `${value / 1000} rb`;
                const active = amount === formatDigits(String(value));
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAmount(formatDigits(String(value)))}
                    className={cn(
                      "h-9 rounded-full border px-3 text-xs font-semibold transition-colors",
                      active
                        ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                        : "border-line bg-surface text-muted hover:text-ink",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            label="Tanggal uang saku masuk"
            htmlFor="incomeDay"
            hint="Dipakai untuk menghitung siklus bulanan dan prediksi kapan uangmu habis."
            error={state?.fieldErrors?.incomeDay}
          >
            <select
              id="incomeDay"
              name="incomeDay"
              defaultValue={String(defaultDay || 1)}
              className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
            >
              {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
                <option key={day} value={day}>
                  Tanggal {day}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex items-start gap-3 rounded-xl bg-surface-2/70 px-4 py-3 text-xs text-muted">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong dark:text-brand" aria-hidden="true" />
            <p>
              Bisa diubah kapan saja di Pengaturan. Kalau uang saku tidak tetap, isi angka rata-rata
              saja — kamu bisa menambah pemasukan lain nanti.
            </p>
          </div>
        </div>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Menyimpan…
          </>
        ) : (
          "Simpan & mulai"
        )}
      </Button>
    </form>
  );
}
