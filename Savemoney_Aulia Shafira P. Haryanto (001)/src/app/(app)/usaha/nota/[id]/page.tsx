import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Printer } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessProfile, getSale } from "@/lib/queries/business";
import { orderStatusLabel, daysWaiting, nextOrderStatus, isOverdue } from "@/lib/business/status";
import { kasbonReminderText, orderReadyText, paymentMethodLabel, receiptText, receiptWhatsAppLink } from "@/lib/business/nota";
import { remainingDue } from "@/lib/business/money";
import { updateOrderStatusAction } from "@/lib/actions/business";
import { formatDateID, formatTimeID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReceiptActions } from "@/components/business/receipt-actions";
import { AddPaymentForm, CancelSaleForm } from "@/components/business/sale-forms";

export const metadata: Metadata = { title: "Nota" };

const STATUS_TONE = {
  paid: "success",
  partial: "warning",
  unpaid: "warning",
  cancelled: "danger",
} as const;

const STATUS_LABEL = { paid: "Lunas", partial: "DP", unpaid: "Belum bayar", cancelled: "Dibatalkan" } as const;

export default async function NotaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;
  const [sale, profile] = await Promise.all([
    getSale(user.id, id),
    getBusinessProfile(user.id),
  ]);
  if (!sale) notFound();

  const businessName = profile?.name ?? "Usaha saya";
  const remaining = remainingDue(sale.total, sale.paidAmount);
  const status = sale.status as keyof typeof STATUS_LABEL;
  const phone = sale.customer?.phone ?? null;

  const text = receiptText({
    business: {
      name: businessName,
      address: profile?.address,
      contact: profile?.contact,
      bankName: profile?.bankName,
      accountNumber: profile?.accountNumber,
      accountHolder: profile?.accountHolder,
      qrisLabel: profile?.qrisLabel,
    },
    code: sale.code,
    date: sale.date,
    customerName: sale.customerName,
    items: sale.items,
    subtotal: sale.subtotal,
    discountAmount: sale.discountAmount,
    total: sale.total,
    paidAmount: sale.paidAmount,
    paymentMethod: sale.paymentMethod,
    note: sale.note,
  });

  const waLink = receiptWhatsAppLink(phone, text);
  const next = sale.orderStatus ? nextOrderStatus(sale.orderStatus) : null;
  const readyText =
    sale.orderStatus === "ready" || sale.orderStatus === "processing"
      ? orderReadyText({ businessName, customerName: sale.customerName ?? "Kak", code: sale.code, total: sale.total })
      : null;
  const readyLink = readyText ? receiptWhatsAppLink(phone, readyText) : null;
  const reminder =
    remaining > 0
      ? kasbonReminderText({ businessName, customerName: sale.customerName ?? "Kak", amount: remaining, code: sale.code })
      : null;
  const reminderLink = reminder ? receiptWhatsAppLink(phone, reminder) : null;

  return (
    <div className="space-y-4">
      <Link href="/usaha" className="no-print inline-flex items-center gap-1 text-xs font-medium text-muted">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Kembali
      </Link>

      <div className="no-print flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-ink">Nota {sale.code}</h1>
          <p className="mt-0.5 text-xs text-muted">
            {formatDateID(sale.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} ·{" "}
            {formatTimeID(sale.date)}
          </p>
        </div>
        <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
      </div>

      <article className="card print-area p-5">
        <header className="border-b border-line pb-3 text-center">
          <p className="text-base font-bold text-ink">{businessName}</p>
          {profile?.address ? <p className="mt-0.5 text-[11px] text-muted">{profile.address}</p> : null}
          {profile?.contact ? <p className="text-[11px] text-muted">Telp/WA {profile.contact}</p> : null}
        </header>

        <div className="mt-3 flex items-start justify-between gap-2 text-[11px] text-muted">
          <div>
            <p className="font-semibold text-ink">{sale.code}</p>
            <p>{formatDateID(sale.date)} · {formatTimeID(sale.date)}</p>
          </div>
          <div className="text-right">
            <p>{sale.customerName ?? "Pelanggan umum"}</p>
            <p>{paymentMethodLabel(sale.paymentMethod)}</p>
          </div>
        </div>

        <ul className="mt-3 divide-y divide-line border-y border-line py-1">
          {sale.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-2 py-1.5 text-xs">
              <div className="min-w-0">
                <p className="truncate text-ink">{item.name}</p>
                <p className="text-[11px] text-muted">
                  {item.qty} {item.unit} × {formatRupiah(item.price)}
                </p>
              </div>
              <p className="money shrink-0 font-semibold text-ink">{formatRupiah(item.total)}</p>
            </li>
          ))}
        </ul>

        <dl className="mt-2 space-y-1 text-xs">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="money text-ink">{formatRupiah(sale.subtotal)}</dd>
          </div>
          {sale.discountAmount > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Diskon</dt>
              <dd className="money text-ink">-{formatRupiah(sale.discountAmount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line pt-1 text-sm">
            <dt className="font-semibold text-ink">Total</dt>
            <dd className="money font-bold text-ink">{formatRupiah(sale.total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Dibayar</dt>
            <dd className="money text-ink">{formatRupiah(sale.paidAmount)}</dd>
          </div>
          {remaining > 0 ? (
            <div className="flex justify-between">
              <dt className="font-semibold text-danger">Sisa</dt>
              <dd className="money font-semibold text-danger">{formatRupiah(remaining)}</dd>
            </div>
          ) : null}
        </dl>

        {sale.note ? <p className="mt-2 text-[11px] text-muted">Catatan: {sale.note}</p> : null}

        {profile?.bankName || profile?.qrisLabel ? (
          <div className="mt-3 rounded-lg bg-surface-2 p-2.5 text-[11px] text-muted">
            <p className="font-semibold text-ink">Pembayaran</p>
            {profile?.bankName && profile?.accountNumber ? (
              <p>
                {profile.bankName} {profile.accountNumber}
                {profile.accountHolder ? ` a.n. ${profile.accountHolder}` : ""}
              </p>
            ) : null}
            {profile?.qrisLabel ? <p>QRIS: {profile.qrisLabel}</p> : null}
          </div>
        ) : null}

        <p className="mt-3 text-center text-[11px] text-muted">Terima kasih sudah belanja 🙏</p>
      </article>

      <div className="no-print space-y-4">
        <ReceiptActions text={text} waLink={waLink} />

        {sale.orderStatus ? (
          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Status order</h2>
              <Badge tone={sale.orderStatus === "ready" ? "success" : "neutral"}>
                {orderStatusLabel(sale.orderStatus)}
              </Badge>
            </div>
            <p className="mt-1 text-[11px] text-muted">
              {sale.dueAt
                ? `Estimasi selesai ${formatDateID(sale.dueAt, { day: "numeric", month: "short" })} · menunggu ${daysWaiting(sale.date)} hari`
                : `Menunggu ${daysWaiting(sale.date)} hari`}
              {isOverdue({ orderStatus: sale.orderStatus, dueAt: sale.dueAt }) ? " · lewat estimasi" : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {next ? (
                <form action={updateOrderStatusAction}>
                  <input type="hidden" name="saleId" value={sale.id} />
                  <input type="hidden" name="status" value={next} />
                  <Button type="submit" size="sm">
                    Tandai {orderStatusLabel(next).toLowerCase()}
                  </Button>
                </form>
              ) : null}
              {readyLink ? (
                <a
                  href={readyLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-2"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Kabari siap diambil
                </a>
              ) : null}
            </div>
            {!phone && readyText ? (
              <p className="mt-2 text-[11px] text-muted">Nomor WA pelanggan belum ada. Simpan di halaman Pelanggan.</p>
            ) : null}
          </section>
        ) : null}

        {sale.payments.length > 0 ? (
          <section className="card p-4">
            <h2 className="text-sm font-semibold text-ink">Pembayaran masuk</h2>
            <ul className="mt-2 divide-y divide-line">
              {sale.payments.map((payment) => (
                <li key={payment.id} className="flex items-center justify-between py-1.5 text-xs">
                  <span className="text-muted">
                    {formatDateID(payment.paidAt, { day: "numeric", month: "short" })} · {paymentMethodLabel(payment.method)}
                  </span>
                  <span className="money font-semibold text-ink">{formatRupiah(payment.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {sale.status !== "cancelled" && remaining > 0 ? (
          <section className="card p-4">
            <h2 className="mb-2 text-sm font-semibold text-ink">Pelunasan / cicilan</h2>
            <AddPaymentForm saleId={sale.id} remaining={remaining} />
            {reminderLink ? (
              <a href={reminderLink} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-strong dark:text-brand">
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Kirim pengingat sopan
              </a>
            ) : null}
          </section>
        ) : null}

        {sale.status === "cancelled" ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">
            Dibatalkan {sale.cancelledAt ? formatDateID(sale.cancelledAt) : ""}
            {sale.cancelReason ? ` · ${sale.cancelReason}` : ""}. Stok sudah dikembalikan bila dilacak.
          </p>
        ) : (
          <CancelSaleForm saleId={sale.id} />
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-muted">
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          Tombol cetak memakai dialog print browser. Tidak ada pengiriman otomatis.
        </p>
      </div>
    </div>
  );
}
