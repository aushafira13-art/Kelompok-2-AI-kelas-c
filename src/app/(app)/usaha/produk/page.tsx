import type { Metadata } from "next";
import Link from "next/link";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings, getProducts } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { setProductArchivedAction } from "@/lib/actions/business";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { activeProductLimit } from "@/lib/subscription/limits";
import { ProductManager } from "@/components/business/product-manager";
import { formatRupiah } from "@/lib/utils";

export const metadata: Metadata = { title: "Produk" };

export default async function ProdukPage() {
  const user = await requireOnboardedUser();
  const [settings, all, pro] = await Promise.all([
    getBusinessSettings(user.id),
    getProducts(user.id, { includeArchived: true }),
    isPro(user),
  ]);
  const template = getTemplate(settings.businessType);
  const active = all.filter((product) => !product.isArchived);
  const archived = all.filter((product) => product.isArchived);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">{template.itemNoun}</h1>
        <p className="mt-0.5 text-xs text-muted">{template.tagline}</p>
      </header>

      {!pro ? (
        <div className="card flex items-center justify-between gap-3 p-3">
          <p className="text-xs text-muted">
            Paket Gratis: <span className="font-semibold text-ink">{active.length}</span> dari{" "}
            {activeProductLimit(false)} produk aktif. Produk tanpa batas ada di paket Pro.
          </p>
          <Link
            href={`/langganan?fitur=${PRO_FEATURES.unlimitedProducts}`}
            className="shrink-0 text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Upgrade
          </Link>
        </div>
      ) : null}

      <ProductManager
        products={active}
        template={{
          itemNoun: template.itemNoun,
          defaultKind: template.defaultKind,
          units: template.units,
          stockMode: template.features.stock,
        }}
      />

      {archived.length > 0 ? (
        <section className="card p-4">
          <h2 className="text-sm font-semibold text-ink">Arsip</h2>
          <p className="mt-0.5 text-[11px] text-muted">
            Tidak tampil di kasir, tapi riwayat nota tetap menyimpan nama dan harga saat transaksi.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {archived.map((product) => (
              <li key={product.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{product.name}</p>
                  <p className="text-[11px] text-muted">{formatRupiah(product.price)} / {product.unit}</p>
                </div>
                <form action={setProductArchivedAction}>
                  <input type="hidden" name="id" value={product.id} />
                  <input type="hidden" name="archived" value="0" />
                  <button
                    type="submit"
                    className="h-9 rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:bg-surface-2"
                  >
                    Aktifkan
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
