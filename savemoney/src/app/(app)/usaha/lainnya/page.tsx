import type { Metadata } from "next";
import Link from "next/link";
import {
  Archive,
  ArrowLeftRight,
  Calculator,
  ClipboardList,
  Coins,
  Package,
  Receipt,
  Settings,
  Store,
  Wallet,
} from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { isPro, PRO_FEATURES, type ProFeatureKey } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Lainnya" };

export default async function LainnyaPage() {
  const user = await requireOnboardedUser();
  const settings = await getBusinessSettings(user.id);
  const template = getTemplate(settings.businessType);
  const pro = await isPro(user);

  type MenuItem = {
    href: string;
    label: string;
    desc: string;
    icon: typeof Archive;
    /** Kunci fitur Pro; bila terkunci, tautan diarahkan ke /langganan. */
    proFeature?: ProFeatureKey;
  };

  const rawItems: (MenuItem | null)[] = [
    { href: "/usaha/hpp", label: "HPP", desc: "Hitung modal dari resep dan bahan", icon: Calculator, proFeature: PRO_FEATURES.hpp },
    template.features.stock !== "off"
      ? { href: "/usaha/stok", label: "Stok", desc: "Isi ulang dan koreksi barang", icon: Archive }
      : null,
    template.features.orders || template.features.preorder
      ? {
          href: "/usaha/pesanan",
          label: "Pesanan",
          desc: template.features.preorder ? "Pre-order per tanggal ambil" : "Order yang belum selesai",
          icon: ClipboardList,
          proFeature: template.features.preorder ? PRO_FEATURES.preorder : undefined,
        }
      : null,
    { href: "/usaha/pengeluaran", label: "Pengeluaran", desc: "Catat biaya operasional harian", icon: Coins },
    { href: "/usaha/tutup-kasir", label: "Tutup kasir", desc: "Cocokkan uang tunai di laci", icon: Wallet, proFeature: PRO_FEATURES.cashClose },
    { href: "/usaha/profil", label: "Profil usaha", desc: "Nama, kontak, rekening, QRIS", icon: Store },
    { href: "/pengaturan", label: "Pengaturan", desc: "Mode aplikasi dan alat pribadi", icon: Settings },
  ];
  const items = rawItems.filter((item): item is MenuItem => item !== null);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Lainnya</h1>
        <p className="mt-0.5 text-xs text-muted">
          {template.label} · fitur mengikuti jenis usaha, bisa diubah di Pengaturan.
        </p>
      </header>

      <ul className="card divide-y divide-line overflow-hidden">
        {items.map((item) => {
          const Icon = item.icon;
          const locked = Boolean(item.proFeature) && !pro;
          const href = locked ? `/langganan?fitur=${item.proFeature}` : item.href;
          return (
            <li key={item.href}>
              <Link href={href} className="flex min-h-[60px] items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong dark:text-brand">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{item.label}</span>
                  <span className="block text-[11px] text-muted">{item.desc}</span>
                </span>
                {item.proFeature ? (
                  <Badge tone={locked ? "warning" : "brand"}>{locked ? "Pro · terkunci" : "Pro"}</Badge>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <section className="card p-4">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-4 w-4 text-muted" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">Alat pribadi</h2>
          <Badge tone={settings.showPersonalTools ? "success" : "neutral"}>
            {settings.showPersonalTools ? "Aktif" : "Nonaktif"}
          </Badge>
        </div>
        <p className="mt-1 text-[11px] text-muted">
          Catatan uang saku dan split bill tetap ada, hanya disembunyikan dari menu utama saat mode pedagang.
        </p>
        <Link href="/pengaturan" className="mt-2 inline-flex text-xs font-semibold text-brand-strong dark:text-brand">
          {settings.showPersonalTools ? "Sembunyikan" : "Tampilkan"} alat pribadi
        </Link>
      </section>

      <section className="card p-4">
        <div className="flex items-center gap-2">
          <Receipt className="h-4 w-4 text-muted" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">Nota</h2>
        </div>
        <p className="mt-1 text-[11px] text-muted">
          Nota dibuka dari daftar transaksi. Cetak lewat dialog print browser, kirim manual lewat WhatsApp.
        </p>
        <Link href="/usaha/laporan" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-strong dark:text-brand">
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
          Lihat transaksi di Laporan
        </Link>
      </section>
    </div>
  );
}
