"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, CreditCard, LayoutDashboard, Package, ScrollText, Users } from "lucide-react";

import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/admin/pembayaran", label: "Pembayaran", icon: CreditCard, exact: false },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users, exact: false },
  { href: "/admin/paket", label: "Paket", icon: Package, exact: false },
  { href: "/admin/log", label: "Log", icon: ScrollText, exact: false },
  { href: "/admin/ai", label: "AI", icon: Bot, exact: false },
] as const;

export function AdminNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigasi admin"
      className={
        orientation === "horizontal"
          ? "flex items-center gap-1 overflow-x-auto"
          : "flex flex-col gap-1 px-3"
      }
    >
      {ITEMS.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors",
              orientation === "horizontal" ? "shrink-0" : "w-full",
              active
                ? "bg-brand-soft text-brand-strong dark:text-brand"
                : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
