import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessProfile, getCustomerLedger } from "@/lib/queries/business";
import { kasbonReminderText, receiptWhatsAppLink } from "@/lib/business/nota";
import { SALE_STATUS_LABELS } from "@/lib/business/templates";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Detail pelanggan" };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;
  const [ledger, profile] = await Promise.all([getCustomerLedger(user.id, id), getBusinessProfile(user.id)]);
  if (!ledger) notFound();

  const businessName = profile?.name ?? "Usaha saya";
  const reminder = kasbonReminderText({
    businessName,
    customerName: ledger.customer.name,
    amount: ledger.unpaid,
  });
  const waLink = receiptWhatsAppLink(ledger.customer.phone, reminder);

  return (
    <div className="space-y-4">
      <Link href="/usaha/pelanggan" className="inline-flex items-center gap-1 text-xs font-medium text-muted">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Pelanggan
      </Link>

      <header>
        <h1 className="text-xl font-bold text-ink">{ledger.customer.name}</h1>
        <p className="mt-0.5 text-xs text-muted">
          {ledger.customer.phone ?? "Tanpa nomor WA"}
          {ledger.customer.note ? ` · ${ledger.customer.note}` : ""}
        </p>
      </header>

      <div className="card grid grid-cols-2 divide-x divide-line">
        <div className="px-4 py-3">
          <p className="text-[11px] text-muted">Total belanja</p>
          <p className="money mt-0.5 text-base font-bold text-ink">{formatRupiah(ledger.total)}</p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] text-muted">Kasbon</p>
          <p className="money mt-0.5 text-base font-bold text-ink">{formatRupiah(ledger.unpaid)}</p>
        </div>
      </div>

      {ledger.unpaid > 0 && waLink ? (
        <a
          href={waLink}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-2"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Tagih kasbon lewat WhatsApp
        </a>
      ) : null}

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Riwayat transaksi</h2>
        {ledger.sales.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Belum ada transaksi.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {ledger.sales.map((sale) => (
              <li key={sale.id}>
                <Link href={`/usaha/nota/${sale.id}`} className="flex min-h-[52px] items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{sale.code}</p>
                    <p className="text-[11px] text-muted">
                      {formatDateID(sale.date, { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                      {sale.items.length} item
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="money text-sm font-semibold text-ink">{formatRupiah(sale.total)}</p>
                    <Badge
                      tone={
                        sale.status === "paid" ? "success" : sale.status === "cancelled" ? "danger" : "warning"
                      }
                    >
                      {SALE_STATUS_LABELS[sale.status as keyof typeof SALE_STATUS_LABELS] ?? sale.status}
                    </Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
