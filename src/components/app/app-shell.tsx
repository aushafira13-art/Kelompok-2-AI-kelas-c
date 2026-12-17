import Link from "next/link";
import { LogOut, Plus, ShieldCheck, ShoppingCart } from "lucide-react";
import type { CurrentUser } from "@/lib/auth/current-user";
import { logoutAction } from "@/lib/auth/actions";
import { initials } from "@/lib/utils";
import { Wordmark } from "@/components/ui/logo";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { BottomNav, SidebarNav } from "@/components/app/nav";

export function AppShell({
  user,
  pro,
  admin,
  children,
}: {
  user: CurrentUser;
  pro: boolean;
  admin?: boolean;
  children: React.ReactNode;
}) {
  const isTrader = user.mode === "pedagang";
  const homeHref = isTrader ? "/usaha" : "/dashboard";
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
        <div className="px-5 py-5">
          <Link href={homeHref} aria-label="Savemoney — beranda">
            <Wordmark />
          </Link>
        </div>
        <SidebarNav mode={user.mode} showPersonalTools={user.showPersonalTools} />
        <div className="mt-auto space-y-3 border-t border-line p-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong dark:text-brand"
            >
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
              <Link
                href="/langganan"
                aria-label="Lihat paket langganan"
                className="mt-1 inline-flex"
              >
                <Badge tone={pro ? "brand" : "neutral"}>{pro ? "Pro" : "Gratis"}</Badge>
              </Link>
            </div>
          </div>
          {admin ? (
            <Link
              href="/admin"
              className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Panel Admin
            </Link>
          ) : null}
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
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur lg:hidden">
          <Link href={homeHref} aria-label="Savemoney — beranda">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link
              href="/pengaturan"
              aria-label="Buka pengaturan"
              className="flex h-11 w-11 items-center justify-center"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong dark:text-brand">
                {initials(user.name)}
              </span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl px-4 pb-32 pt-4 sm:px-6 lg:pb-16 lg:pt-8">
          {children}
        </main>
      </div>

      <Link
        href={isTrader ? "/usaha/kasir" : "/transactions/new"}
        aria-label={isTrader ? "Buka kasir" : "Catat pengeluaran baru"}
        className="print:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-strong text-white shadow-lg shadow-brand/30 transition-transform active:scale-95 lg:right-8 lg:bottom-8"
      >
        {isTrader ? (
          <ShoppingCart className="h-6 w-6" aria-hidden="true" />
        ) : (
          <Plus className="h-6 w-6" aria-hidden="true" />
        )}
      </Link>

      <BottomNav mode={user.mode} showPersonalTools={user.showPersonalTools} />
    </div>
  );
}
