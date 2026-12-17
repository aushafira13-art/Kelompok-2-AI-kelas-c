import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings, getProducts, listCustomers } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { PointOfSale } from "@/components/business/point-of-sale";

export const metadata: Metadata = { title: "Kasir" };

export default async function KasirPage() {
  const user = await requireOnboardedUser();
  const [settings, products, customers] = await Promise.all([
    getBusinessSettings(user.id),
    getProducts(user.id),
    listCustomers(user.id),
  ]);
  const template = getTemplate(settings.businessType);

  return (
    <div className="space-y-3">
      <header>
        <h1 className="text-xl font-bold text-ink">Kasir</h1>
        <p className="mt-0.5 text-xs text-muted">
          Ketuk {template.itemNoun.toLowerCase()} untuk masuk keranjang. Harga dan HPP tersimpan saat transaksi.
        </p>
      </header>

      <PointOfSale
        products={products}
        customers={customers.map((customer) => ({
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          unpaid: customer.unpaid,
        }))}
        template={{
          itemNoun: template.itemNoun,
          orders: template.features.orders,
          kasbon: template.features.kasbon,
        }}
      />
    </div>
  );
}
