import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { Sidebar } from "@/components/sidebar";

// Every dashboard page reads the session, so this route is intentionally
// dynamic. Without this Next tries to prerender it and fails on cookies().
export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await connection();
  const session = await auth();
  if (!session?.user) redirect("/login?next=/dashboard");

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)] lg:flex-row">
      <Sidebar email={session.user.email ?? ""} />
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">{children}</main>
    </div>
  );
}
