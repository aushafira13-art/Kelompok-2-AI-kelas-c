import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke akun Savemoney untuk melanjutkan pencatatan keuanganmu.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.onboardedAt ? "/dashboard" : "/onboarding");

  const { next } = await searchParams;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Selamat datang lagi</h1>
        <p className="mt-1 text-sm text-muted">
          Masuk untuk melihat sisa uang dan catatan pengeluaranmu.
        </p>
      </div>

      <AuthForm mode="login" nextPath={next} />

      <div className="mt-6 rounded-xl border border-line bg-surface-2/60 px-4 py-3 text-xs text-muted">
        <p className="font-semibold text-ink">Mau coba dulu?</p>
        <p className="mt-1">
          Email <span className="font-medium text-ink">demo@savemoney.id</span> · password{" "}
          <span className="font-medium text-ink">demo1234</span>
        </p>
      </div>
    </>
  );
}
