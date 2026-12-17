import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, ChevronRight } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings } from "@/lib/queries/business";
import { getHppOverview } from "@/lib/queries/hpp";
import { getTemplate } from "@/lib/business/templates";
import { formatRupiah } from "@/lib/utils";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { LockedFeature } from "@/components/subscription/locked-feature";

export const metadata: Metadata = { title: "HPP" };

export default async function HppPage() {
  const user = await requireOnboardedUser();
  const pro = await isPro(user);
  const [settings, overview] = await Promise.all([getBusinessSettings(user.id), getHppOverview(user.id)]);
  const template = getTemplate(settings.businessType);
  const withRecipe = overview.filter((row) => row.hasRecipe).length;

  if (!pro) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-xl font-bold text-ink">HPP</h1>
          <p className="mt-0.5 text-xs text-muted">
            Hitung modal satu {template.itemNoun.toLowerCase()} dari resep, kemasan, tenaga kerja, dan biaya lain.
          </p>
        </header>
        <LockedFeature feature={PRO_FEATURES.hpp} title="Kalkulator HPP" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">HPP</h1>
        <p className="mt-0.5 text-xs text-muted">
          Hitung modal satu {template.itemNoun.toLowerCase()} dari resep, kemasan, tenaga kerja, dan biaya lain. Angka
          HPP dipakai kasir untuk menghitung laba.
        </p>
      </header>

      {overview.length === 0 ? (
        <div className="card p-5 text-center">
          <p className="text-sm font-semibold text-ink">Belum ada {template.itemNoun.toLowerCase()}</p>
          <p className="mt-1 text-xs text-muted">
            Tambah {template.itemNoun.toLowerCase()} dulu di halaman Produk, lalu hitung HPP-nya di sini.
          </p>
          <Link
            href="/usaha/produk"
            className="mt-3 inline-flex min-h-[44px] items-center text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Buka Produk
          </Link>
        </div>
      ) : (
        <>
          <section className="card p-4">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-muted" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">Ringkasan</h2>
            </div>
            <p className="mt-1 text-xs text-muted">
              {withRecipe} dari {overview.length} {template.itemNoun.toLowerCase()} sudah punya resep.
            </p>
          </section>

          <ul className="card divide-y divide-line p-0">
            {overview.map((row) => (
              <li key={row.product.id}>
                <Link
                  href={`/usaha/hpp/${row.product.id}`}
                  className="flex min-h-[64px] items-center gap-3 px-4 py-3 hover:bg-surface-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-ink">{row.product.name}</p>
                      {row.hasRecipe ? (
                        row.hppPerUnit === null ? (
                          <Badge tone="warning">Jumlah produksi 0</Badge>
                        ) : row.marginPercent < 0 ? (
                          <Badge tone="danger">Margin {row.marginPercent}%</Badge>
                        ) : (
                          <Badge tone={row.marginPercent >= 30 ? "success" : "neutral"}>
                            Margin {row.marginPercent}%
                          </Badge>
                        )
                      ) : (
                        <Badge tone="neutral">Belum ada resep</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Jual {formatRupiah(row.product.price)} / {row.product.unit} · HPP produk{" "}
                      {formatRupiah(row.product.cost)}
                      {row.hppPerUnit === null ? "" : ` · resep ${formatRupiah(row.hppPerUnit)}`}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>

          <p className="text-[11px] text-muted">
            Mengubah HPP hanya berlaku untuk penjualan berikutnya. Nota lama tetap memakai HPP saat transaksi terjadi.
          </p>
        </>
      )}
    </div>
  );
}
