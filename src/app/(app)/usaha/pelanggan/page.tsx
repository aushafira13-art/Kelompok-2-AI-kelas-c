import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { listCustomers } from "@/lib/queries/business";
import { formatRupiah } from "@/lib/utils";
import { CustomerManager } from "@/components/business/customer-manager";

export const metadata: Metadata = { title: "Pelanggan" };

export default async function PelangganPage() {
  const user = await requireOnboardedUser();
  const customers = await listCustomers(user.id);
  const totalUnpaid = customers.reduce((sum, customer) => sum + customer.unpaid, 0);
  const withDebt = customers.filter((customer) => customer.unpaid > 0).length;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Pelanggan</h1>
        <p className="mt-0.5 text-xs text-muted">Riwayat belanja dan kasbon, siap ditagih lewat WhatsApp.</p>
      </header>

      {customers.length > 0 ? (
        <div className="card grid grid-cols-2 divide-x divide-line">
          <div className="px-4 py-3">
            <p className="text-[11px] text-muted">Total kasbon</p>
            <p className="money mt-0.5 text-base font-bold text-ink">{formatRupiah(totalUnpaid)}</p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] text-muted">Pelanggan berutang</p>
            <p className="mt-0.5 text-base font-bold text-ink">{withDebt} orang</p>
          </div>
        </div>
      ) : null}

      <CustomerManager
        customers={customers.map((customer) => ({
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          note: customer.note,
          unpaid: customer.unpaid,
          transactions: customer.transactions,
          lastVisit: customer.lastVisit,
        }))}
      />
    </div>
  );
}
