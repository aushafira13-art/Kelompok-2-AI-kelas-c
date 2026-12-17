import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock3,
  Package,
  ShoppingCart,
  Store,
  UsersRound,
  Wallet,
} from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessOverview } from "@/lib/queries/business";
import { SALE_STATUS_LABELS, getTemplate } from "@/lib/business/templates";
import { orderStatusLabel } from "@/lib/business/status";
import { formatDateID, greetingID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Usaha" };

const quickLinks = [
  { href: "/usaha/kasir", label: "Kasir", icon: ShoppingCart },
  { href: "/usaha/produk", label: "Produk", icon: Package },
  { href: "/usaha/pelanggan", label: "Pelanggan", icon: UsersRound },
  { href: "/usaha/laporan", label: "Laporan", icon: BarChart3 },
];

export default async function UsahaPage() {
  const user = await requireOnboardedUser();
  const data = await getBusinessOverview(user.id);
  const template = getTemplate(data.settings.businessType);
  const businessName = data.profile?.name ?? `Usaha ${user.name.split(" ")[0]}`;

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted">
            {greetingID()}, {user.name.split(" ")[0]}
          </p>
          <h1 className="mt-0.5 truncate text-xl font-bold text-ink">{businessName}</h1>
          <p className="mt-0.5 text-[11px] text-muted">
            {template.label} · {formatDateID(new Date())}
          </p>
        </div>
        <Link href="/usaha/lainnya" className="shrink-0">
          <Badge tone="brand">Atur</Badge>
        </Link>
      </header>

      <section className="card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-strong via-brand to-emerald-400 p-5 text-white">
          <p className="flex items-center gap-1.5 text-xs font-medium text-white/85">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            Omzet hari ini
          </p>
          <p className="money mt-1 text-[2rem] font-extrabold leading-tight">{formatRupiah(data.omzet)}</p>
          <p className="mt-1 text-[11px] text-white/85">
            {data.transaksi} transaksi · laba kotor {formatRupiah(data.laba)}
          </p>
        </div>
        <div className="grid grid-cols-3 divide-x divide-line">
          <div className="px-3 py-3.5">
            <p className="text-[11px] text-muted">Biaya hari ini</p>
            <p className="money mt-0.5 text-sm font-bold text-ink">{formatRupiah(data.biaya)}</p>
          </div>
          <div className="px-3 py-3.5">
            <p className="text-[11px] text-muted">Piutang</p>
            <p className="money mt-0.5 text-sm font-bold text-ink">{formatRupiah(data.piutang)}</p>
          </div>
          <div className="px-3 py-3.5">
            <p className="text-[11px] text-muted">Kasbon</p>
            <p className="mt-0.5 text-sm font-bold text-ink">{data.debtorCount} orang</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2">
        {quickLinks.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-[11px] font-semibold text-ink hover:bg-surface-2"
            >
              <Icon className="h-5 w-5 text-brand-strong dark:text-brand" aria-hidden="true" />
              {link.label}
            </Link>
          );
        })}
      </div>

      {data.lowStock.length > 0 ? (
        <section className="card p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-danger" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">Stok menipis</h2>
            <Link href="/usaha/stok" className="ml-auto text-[11px] font-semibold text-brand-strong dark:text-brand">
              Isi stok
            </Link>
          </div>
          <ul className="mt-2 space-y-1.5">
            {data.lowStock.slice(0, 4).map((product) => (
              <li key={product.id} className="flex items-center justify-between text-xs">
                <span className="truncate text-ink">{product.name}</span>
                <span className="ml-2 shrink-0 font-semibold text-danger">
                  {product.stock} {product.unit}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {template.features.orders && data.waitingOrders.length > 0 ? (
        <section className="card p-4">
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">Belum diambil</h2>
            <Link href="/usaha/pesanan" className="ml-auto text-[11px] font-semibold text-brand-strong dark:text-brand">
              Lihat semua
            </Link>
          </div>
          <ul className="mt-2 space-y-1.5">
            {data.waitingOrders.slice(0, 4).map((order) => (
              <li key={order.id}>
                <Link href={`/usaha/nota/${order.id}`} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-ink">
                    {order.code} · {order.customerName ?? "Tanpa nama"}
                  </span>
                  <Badge tone={order.orderStatus === "ready" ? "success" : "neutral"}>
                    {orderStatusLabel(order.orderStatus)}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Transaksi terakhir</h2>
          <Link href="/usaha/laporan" className="flex items-center gap-1 text-[11px] font-semibold text-brand-strong dark:text-brand">
            Laporan <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
        {data.recent.length === 0 ? (
          <div className="mt-3 rounded-xl bg-surface-2 p-4 text-center">
            <p className="text-xs font-medium text-ink">Belum ada transaksi</p>
            <p className="mt-1 text-[11px] text-muted">Mulai dari kasir, tombol besar supaya cepat diketuk.</p>
            <Link href="/usaha/kasir" className={buttonClasses({ size: "sm", className: "mt-3" })}>
              Buka kasir
            </Link>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {data.recent.map((sale) => (
              <li key={sale.id}>
                <Link href={`/usaha/nota/${sale.id}`} className="flex min-h-[52px] items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {sale.code} · {sale.customerName ?? "Umum"}
                    </p>
                    <p className="text-[11px] text-muted">
                      {formatDateID(sale.date, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="money text-sm font-semibold text-ink">{formatRupiah(sale.total)}</p>
                    <Badge tone={sale.status === "paid" ? "success" : sale.status === "cancelled" ? "danger" : "warning"}>
                      {SALE_STATUS_LABELS[sale.status as keyof typeof SALE_STATUS_LABELS] ?? sale.status}
                    </Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.settings.mode === "mahasiswa" ? (
        <Link href="/dashboard" className="flex items-center gap-2 text-xs font-medium text-muted">
          <Store className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke beranda pribadi
        </Link>
      ) : null}
    </div>
  );
}
