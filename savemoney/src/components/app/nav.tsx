"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  HandCoins,
  Home,
  LayoutGrid,
  Package,
  PartyPopper,
  Receipt,
  Settings,
  ShoppingCart,
  Store,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Tampil di bottom nav (maks 5). */
  primary: boolean;
  /** Cocok persis, jangan ikut aktif untuk sub-halaman. */
  exact?: boolean;
};

export type NavOptions = {
  mode: string;
  showPersonalTools: boolean;
};

const PERSONAL_PRIMARY: NavItem[] = [
  { href: "/dashboard", label: "Beranda", icon: Home, primary: true },
  { href: "/transactions", label: "Transaksi", icon: Receipt, primary: true },
  { href: "/split-bill", label: "Split Bill", icon: Users, primary: true },
];

const PERSONAL_SECONDARY: NavItem[] = [
  { href: "/utang", label: "Utang-Piutang", icon: HandCoins, primary: false },
  { href: "/kontak", label: "Kontak", icon: UsersRound, primary: false },
  { href: "/anggaran-acara", label: "Anggaran Acara", icon: PartyPopper, primary: false },
];

/** Menu khusus mode mahasiswa; pedagang tidak perlu anggaran acara kampus. */
const MAHASISWA_ONLY = new Set(["/anggaran-acara"]);

const SETTINGS_ITEM: NavItem = { href: "/pengaturan", label: "Pengaturan", icon: Settings, primary: true };

const BUSINESS_PRIMARY: NavItem[] = [
  { href: "/usaha/kasir", label: "Kasir", icon: ShoppingCart, primary: true },
  { href: "/usaha/produk", label: "Produk", icon: Package, primary: true },
  { href: "/usaha/pelanggan", label: "Pelanggan", icon: UsersRound, primary: true },
  { href: "/usaha/laporan", label: "Laporan", icon: BarChart3, primary: true },
  { href: "/usaha/lainnya", label: "Lainnya", icon: LayoutGrid, primary: true },
];

export function navItemsFor({ mode, showPersonalTools }: NavOptions): NavItem[] {
  if (mode === "pedagang") {
    return [
      { href: "/usaha", label: "Beranda usaha", icon: Store, primary: false, exact: true },
      ...BUSINESS_PRIMARY,
      ...(showPersonalTools
        ? [...PERSONAL_PRIMARY, ...PERSONAL_SECONDARY.filter((item) => !MAHASISWA_ONLY.has(item.href))]
        : []),
      SETTINGS_ITEM,
    ];
  }

  return [
    ...(showPersonalTools ? PERSONAL_PRIMARY : PERSONAL_PRIMARY.slice(0, 2)),
    { href: "/usaha", label: "Usaha", icon: Store, primary: true, exact: true },
    ...(showPersonalTools ? PERSONAL_SECONDARY : []),
    SETTINGS_ITEM,
  ];
}

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function SidebarNav({ mode, showPersonalTools }: NavOptions) {
  const pathname = usePathname();
  const items = navItemsFor({ mode, showPersonalTools });

  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-1 px-3">
      {items.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              active
                ? "bg-brand-soft text-brand-strong dark:text-brand"
                : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ mode, showPersonalTools }: NavOptions) {
  const pathname = usePathname();
  const items = navItemsFor({ mode, showPersonalTools })
    .filter((item) => item.primary)
    .slice(0, 5);

  return (
    <nav
      aria-label="Navigasi bawah"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-1">
        {items.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors",
                  active ? "text-brand-strong dark:text-brand" : "text-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-full transition-colors",
                    active && "bg-brand-soft",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
