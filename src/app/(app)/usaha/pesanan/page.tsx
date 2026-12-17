import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, MessageCircle, Plus } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessProfile, getBusinessSettings, getWaitingOrders } from "@/lib/queries/business";
import { listOrdersByDay } from "@/lib/queries/orders";
import { getTemplate } from "@/lib/business/templates";
import {
  ORDER_STATUS_FLOW,
  daysWaiting,
  isOverdue,
  nextOrderStatus as nextLaundryStatus,
  orderStatusLabel,
} from "@/lib/business/status";
import {
  ORDER_STATUSES,
  isFinalOrderStatus,
  nextOrderStatus,
  orderRemaining,
  orderStatusLabel as preorderLabel,
  orderStatusTone,
  orderWhatsAppText,
  type OrderStatus,
} from "@/lib/business/orders";
import { updateOrderStatusAction } from "@/lib/actions/business";
import { advanceOrderAction } from "@/lib/actions/orders";
import { addDays, formatDateID, formatTimeID } from "@/lib/date";
import { wibDayKey } from "@/lib/business/range";
import { whatsappLink } from "@/lib/splitbill/share";
import { formatRupiah } from "@/lib/utils";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Pesanan" };

export default async function PesananPage({
  searchParams,
}: {
  searchParams: Promise<{ tanggal?: string }>;
}) {
  const user = await requireOnboardedUser();
  const settings = await getBusinessSettings(user.id);
  const template = getTemplate(settings.businessType);

  if (template.features.orders) return <LaundryBoard userId={user.id} />;

  if (!template.features.preorder) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-xl font-bold text-ink">Pesanan</h1>
          <p className="mt-0.5 text-xs text-muted">Pre-order dipakai untuk usaha makanan dan lainnya.</p>
        </header>
        <div className="card p-4">
          <p className="text-sm font-medium text-ink">Jenis usaha ini tidak memakai pre-order</p>
          <p className="mt-1 text-xs text-muted">Penjualan langsung dicatat lewat kasir.</p>
          <Link
            href="/usaha/kasir"
            className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Buka kasir
          </Link>
        </div>
      </div>
    );
  }

  const { tanggal } = await searchParams;
  const pro = await isPro(user);
  const newOrderHref = pro ? "/usaha/pesanan/baru" : `/langganan?fitur=${PRO_FEATURES.preorder}`;
  const [{ key, start, orders }, profile] = await Promise.all([
    listOrdersByDay(user.id, tanggal),
    getBusinessProfile(user.id),
  ]);
  const businessName = profile?.name ?? `Usaha ${user.name.split(" ")[0]}`;
  const prevKey = wibDayKey(addDays(start, -1));
  const nextKey = wibDayKey(addDays(start, 1));

  const groups = ORDER_STATUSES.map((status) => ({
    status,
    label: preorderLabel(status),
    items: orders.filter((order) => order.status === status),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">Pesanan</h1>
          <p className="mt-0.5 text-xs text-muted">
            {orders.length} pesanan untuk {formatDateID(start, { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <Link href={newOrderHref} className={buttonClasses({ size: "md", className: "shrink-0" })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Baru
        </Link>
      </header>

      <div className="card flex items-center gap-2 p-2">
        <Link
          href={`/usaha/pesanan?tanggal=${prevKey}`}
          aria-label="Hari sebelumnya"
          className={buttonClasses({ variant: "ghost", size: "icon" })}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold text-ink">
            {key === wibDayKey(new Date())
              ? "Hari ini"
              : formatDateID(start, { day: "numeric", month: "short", year: "numeric" })}
          </p>
          <p className="text-[11px] text-muted">Tanggal ambil/kirim</p>
        </div>
        <Link
          href={`/usaha/pesanan?tanggal=${nextKey}`}
          aria-label="Hari berikutnya"
          className={buttonClasses({ variant: "ghost", size: "icon" })}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>

      <form action="/usaha/pesanan" method="get" className="flex items-center gap-2">
        <label htmlFor="tanggal" className="sr-only">
          Pilih tanggal
        </label>
        <input
          id="tanggal"
          name="tanggal"
          type="date"
          defaultValue={key}
          className="h-11 flex-1 rounded-xl border border-line bg-surface px-3 text-sm text-ink"
        />
        <Button type="submit" variant="outline" size="md">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          Lihat
        </Button>
      </form>

      {orders.length === 0 ? (
        <div className="card p-4">
          <p className="text-sm font-medium text-ink">Belum ada pesanan di tanggal ini</p>
          <p className="mt-1 text-xs text-muted">Catat pre-order supaya tanggal ambil dan DP-nya tidak lupa.</p>
          <Link href={newOrderHref} className={buttonClasses({ size: "md", className: "mt-3 w-full" })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buat pesanan
          </Link>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.status} className="card p-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-ink">{group.label}</h2>
              <Badge tone={orderStatusTone(group.status)}>{group.items.length}</Badge>
            </div>
            <ul className="mt-2 divide-y divide-line">
              {group.items.map((order) => {
                const next = nextOrderStatus(order.status);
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
                const remaining = orderRemaining(order.total, order.dpAmount);
                return (
                  <li key={order.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/usaha/pesanan/${order.id}`}
                          className="block truncate text-sm font-semibold text-ink"
                        >
                          {order.customerName}
                        </Link>
                        <p className="truncate text-[11px] text-muted">
                          {order.code} · {formatTimeID(order.pickupAt)} ·{" "}
                          {order.deliveryType === "delivery" ? "dikirim" : "diambil"} · {order.items.length} item
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {formatRupiah(order.total)}
                          {order.dpAmount > 0 ? ` · DP ${formatRupiah(order.dpAmount)}` : ""}
                          {remaining > 0 && !isFinalOrderStatus(order.status)
                            ? ` · sisa ${formatRupiah(remaining)}`
                            : ""}
                        </p>
                        {order.sale ? (
                          <Link
                            href={`/usaha/nota/${order.sale.id}`}
                            className="mt-1 inline-flex min-h-8 items-center text-[11px] font-semibold text-brand-strong dark:text-brand"
                          >
                            Nota {order.sale.code}
                          </Link>
                        ) : null}
                      </div>
                      <Badge tone={orderStatusTone(order.status)}>{preorderLabel(order.status)}</Badge>
                    </div>
                    <div className="mt-2 flex gap-2">
                      {next === "selesai" ? (
                        <Link
                          href={`/usaha/pesanan/${order.id}`}
                          className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
                        >
                          Selesaikan
                        </Link>
                      ) : next ? (
                        <form action={advanceOrderAction} className="flex-1">
                          <input type="hidden" name="orderId" value={order.id} />
                          <input type="hidden" name="status" value={next} />
                          <Button type="submit" variant="secondary" size="md" className="w-full">
                            Tandai {preorderLabel(next)}
                          </Button>
                        </form>
                      ) : null}
                      {wa ? (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonClasses({ variant: "outline", size: "md", className: next ? "" : "w-full" })}
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          Kabari
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

/** Papan order laundry yang sudah ada: alur status dari nota kasir. */
async function LaundryBoard({ userId }: { userId: string }) {
  const orders = await getWaitingOrders(userId);

  const groups = ORDER_STATUS_FLOW.filter((status) => status !== "picked").map((status) => ({
    status,
    label: orderStatusLabel(status),
    items: orders.filter((order) => order.orderStatus === status),
  }));

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Pesanan</h1>
        <p className="mt-0.5 text-xs text-muted">
          Alur maju satu langkah: {ORDER_STATUS_FLOW.map((status) => orderStatusLabel(status)).join(" → ")}. Koreksi lewat
          pembatalan, bukan mundur diam-diam.
        </p>
      </header>

      {orders.length === 0 ? (
        <div className="card p-4">
          <p className="text-sm font-medium text-ink">Tidak ada order berjalan</p>
          <p className="mt-1 text-xs text-muted">Order laundry muncul di sini setelah dibuat dari kasir.</p>
          <Link
            href="/usaha/kasir"
            className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Buka kasir
          </Link>
        </div>
      ) : (
        groups.map((group) =>
          group.items.length === 0 ? null : (
            <section key={group.status} className="card p-4">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">{group.label}</h2>
                <Badge tone="neutral">{group.items.length}</Badge>
              </div>
              <ul className="mt-2 divide-y divide-line">
                {group.items.map((order) => {
                  const next = nextLaundryStatus(order.orderStatus);
                  const overdue = isOverdue(order);
                  return (
                    <li key={order.id} className="py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/usaha/nota/${order.id}`}
                            className="block truncate text-sm font-medium text-ink"
                          >
                            {order.code} · {order.customerName ?? "Tanpa nama"}
                          </Link>
                          <p className="text-[11px] text-muted">
                            {order.items.length} item · {formatRupiah(order.total)} · menunggu {daysWaiting(order.date)}{" "}
                            hari
                            {order.dueAt
                              ? ` · estimasi ${formatDateID(order.dueAt, { day: "numeric", month: "short" })}`
                              : ""}
                          </p>
                          {overdue ? (
                            <p className="mt-0.5 text-[11px] font-semibold text-danger">Lewat estimasi selesai</p>
                          ) : null}
                        </div>
                        {next ? (
                          <form action={updateOrderStatusAction}>
                            <input type="hidden" name="saleId" value={order.id} />
                            <input type="hidden" name="status" value={next} />
                            <Button type="submit" size="md" variant="secondary">
                              {orderStatusLabel(next)}
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ),
        )
      )}
    </div>
  );
}
