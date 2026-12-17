import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { Wordmark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";

export const metadata: Metadata = {
  title: "Kenalan dulu",
  description: "Isi uang saku bulanan agar Savemoney bisa menghitung batas aman pengeluaranmu.",
};

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.onboardedAt) redirect("/dashboard");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Wordmark />
        <ThemeToggle />
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10 pt-2 sm:px-6">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-strong dark:text-brand">
            Langkah terakhir
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
            Hai {user.name.split(" ")[0]}, Savemoney mau dipakai untuk apa?
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Pilih mode dulu. Mahasiswa mengatur uang saku, pedagang langsung masuk kasir usaha. Bisa
            diganti kapan saja di Pengaturan.
          </p>
        </div>

        <div className="card p-5">
          <OnboardingForm
            defaultIncome={user.monthlyIncome}
            defaultDay={user.incomeDay}
          />
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
          Data ini hanya tersimpan di akunmu. Kamu bisa menghapus seluruh data kapan saja di
          Pengaturan.
        </p>
      </main>
    </div>
  );
}
