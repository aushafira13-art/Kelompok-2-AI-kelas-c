import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";

import { logoutAction } from "@/lib/auth/actions";
import { Wordmark } from "@/components/ui/logo";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminNav } from "@/components/admin/admin-nav";

/** Kerangka area admin: sidebar sendiri, terpisah dari AppShell publik. */
export function AdminShell({
  adminEmail,
  children,
}: {
  adminEmail: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <Link href="/admin" aria-label="Panel admin Savemoney">
            <Wordmark />
          </Link>
        </div>
        <div className="px-5 pb-4">
          <Badge tone="warning">Panel Admin</Badge>
        </div>
        <AdminNav />
        <div className="mt-auto space-y-3 border-t border-line p-4">
          <p className="truncate text-xs text-muted" title={adminEmail}>
            {adminEmail}
          </p>
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Ke aplikasi
          </Link>
          <div className="flex items-center justify-between">
            <ThemeToggle className="h-9 w-9" />
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Keluar
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/85 px-4 pt-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link href="/admin" aria-label="Panel admin Savemoney">
              <Wordmark />
            </Link>
            <div className="flex items-center gap-1">
              <Badge tone="warning">Admin</Badge>
              <ThemeToggle />
            </div>
          </div>
          <div className="mt-1 -mx-1">
            <AdminNav orientation="horizontal" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl px-4 pb-16 pt-4 sm:px-6 lg:pt-8">
          {children}
        </main>
      </div>
    </div>
  );
}
