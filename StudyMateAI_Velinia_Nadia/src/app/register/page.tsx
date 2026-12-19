import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { AuthForm } from "@/components/auth-form";

export const instant = false;

export default async function RegisterPage() {
  await connection();
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <AuthForm mode="register" />
    </main>
  );
}
