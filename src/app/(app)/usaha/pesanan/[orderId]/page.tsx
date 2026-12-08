import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Receipt } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessProfile } from "@/lib/queries/business";
import { getOrderDetail } from "@/lib/queries/orders";
import {
  isFinalOrderStatus,
  nextOrderStatus,
  orderRemaining,
  orderStatusLabel,
  orderStatusTone,
  orderWhatsAppText,
  type OrderStatus,
} from "@/lib/business/orders";
import { formatDateID, formatTimeID } from "@/lib/date";
import { whatsappLink } from "@/lib/splitbill/share";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { OrderStatusActions } from "@/components/business/order-status-actions";

export const metadata: Metadata = { title: "Detail pesanan" };

export default async function PesananDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const user = await requireOnboardedUser();
  const [order, profile] = await Promise.all([getOrderDetail(user.id, orderId), getBusinessProfile(user.id)]);
  if (!order) notFound();

  const businessName = profile?.name ?? `Usaha ${user.name.split(" ")[0]}`;
  const next = isFinalOrderStatus(order.status) ? null : nextOrderStatus(order.status);
  const remaining = orderRemaining(order.total, order.dpAmount);
  const wa = order.customerPhone
    ? whatsappLink(
        order.customerPhone,
        orderWhatsAppText({
          businessName,
          customerName: order.customerName,
          code: order.code,
          status: order.status as OrderStatus,
          pickupAt: order.pickupAt,
          deliveryType: order.deliveryType,
          total: order.total,
          dpAmount: order.dpAmount,
        }),
      )
    : null;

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
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-ink">{order.customerName}</h1>
          <p className="mt-0.5 text-xs text-muted">
            {order.code} · {formatDateID(order.pickupAt, { weekday: "long", day: "numeric", month: "long" })} ·{" "}
            {formatTimeID(order.pickupAt)}
          </p>
        </div>
        <Badge tone={orderStatusTone(order.status)}>{orderStatusLabel(order.status)}</Badge>
      </header>

      <section className="card space-y-2 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">{order.deliveryType === "delivery" ? "Dikirim" : "Diambil"}</span>
          <span className="font-medium text-ink">
            {formatDateID(order.pickupAt, { day: "numeric", month: "short", year: "numeric" })}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Pelanggan</span>
          <span className="font-medium text-ink">
            {order.customerName}
            {order.customerPhone ? ` · ${order.customerPhone}` : ""}
          </span>
        </div>
        {order.note ? (
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="shrink-0 text-muted">Catatan</span>
            <span className="text-right font-medium text-ink">{order.note}</span>
          </div>
        ) : null}
        {order.cancelledAt ? (
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="shrink-0 text-muted">Alasan batal</span>
            <span className="text-right font-medium text-danger">{order.cancelReason ?? "—"}</span>
          </div>
        ) : null}
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Item</h2>
        <ul className="mt-2 divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                <p className="text-[11px] text-muted">
                  {item.qty} {item.unit} × {formatRupiah(item.price)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-ink">{formatRupiah(item.total)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-muted">Total</dt>
            <dd className="font-semibold text-ink">{formatRupiah(order.total)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">DP ({order.dpMethod})</dt>
            <dd className="font-medium text-ink">{formatRupiah(order.dpAmount)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">Sisa</dt>
            <dd className="font-semibold text-ink">{formatRupiah(remaining)}</dd>
          </div>
        </dl>
      </section>

      {order.sale ? (
        <Link
          href={`/usaha/nota/${order.sale.id}`}
          className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
        >
          <Receipt className="h-4 w-4" aria-hidden="true" />
          Lihat nota {order.sale.code}
        </Link>
      ) : null}

      {wa ? (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ variant: "outline", size: "md", className: "w-full" })}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Kabari pelanggan via WA
        </a>
      ) : (
        <p className="text-xs text-muted">Nomor WA pelanggan belum ada, jadi tombol kabari tidak muncul.</p>
      )}

      {!isFinalOrderStatus(order.status) ? <OrderStatusActions orderId={order.id} next={next} /> : null}
    </div>
  );
}
