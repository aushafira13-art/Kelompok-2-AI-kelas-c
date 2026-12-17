import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings, getProducts, listCustomers } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { wibDayKey } from "@/lib/business/range";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { OrderForm } from "@/components/business/order-form";

export const metadata: Metadata = { title: "Pesanan baru" };

export default async function PesananBaruPage() {
  const user = await requireOnboardedUser();
  const settings = await getBusinessSettings(user.id);
  const template = getTemplate(settings.businessType);
  if (!template.features.preorder) redirect("/usaha/pesanan");
  if (!(await isPro(user))) redirect(`/langganan?fitur=${PRO_FEATURES.preorder}`);

  const [products, customers] = await Promise.all([getProducts(user.id), listCustomers(user.id)]);

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2">
        <Link
          href="/usaha/pesanan"
          aria-label="Kembali ke daftar pesanan"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-surface-2"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-ink">Pesanan baru</h1>
          <p className="mt-0.5 text-xs text-muted">Harga dan HPP disalin saat pesanan disimpan.</p>
        </div>
      </header>

      {products.length === 0 ? (
        <div className="card p-4">
          <p className="text-sm font-medium text-ink">Belum ada {template.itemNoun.toLowerCase()} aktif</p>
          <p className="mt-1 text-xs text-muted">Tambahkan dulu supaya bisa dipilih di pesanan.</p>
          <Link
            href="/usaha/produk"
            className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Tambah {template.itemNoun.toLowerCase()}
          </Link>
        </div>
      ) : (
        <OrderForm
          products={products.map((product) => ({
            id: product.id,
            name: product.name,
            price: product.price,
            unit: product.unit,
          }))}
          customers={customers.map((customer) => ({
            id: customer.id,
            name: customer.name,
            phone: customer.phone,
          }))}
          today={wibDayKey()}
        />
      )}
    </div>
  );
}
