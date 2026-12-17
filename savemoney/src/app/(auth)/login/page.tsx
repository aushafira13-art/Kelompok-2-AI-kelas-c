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
    </>
  );
}
