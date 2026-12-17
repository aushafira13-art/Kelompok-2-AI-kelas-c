import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Buat akun Savemoney gratis dan mulai atur uang saku dengan tenang.",
};

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.onboardedAt ? "/dashboard" : "/onboarding");

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Buat akun baru</h1>
        <p className="mt-1 text-sm text-muted">
          Gratis, tanpa kartu kredit. Butuh waktu kurang dari satu menit.
        </p>
      </div>

      <AuthForm mode="register" />
    </>
  );
}
