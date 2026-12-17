import type { Metadata } from "next";
import { CheckCircle2, Clock, Inbox, XCircle } from "lucide-react";

import { approvePaymentAdminAction, rejectPaymentAdminAction } from "@/lib/actions/subscriptions";
import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { formatDateID, formatTimeID } from "@/lib/date";
import { expireStalePayments, PAYMENT_STATUS } from "@/lib/payments/payments";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";

export const metadata: Metadata = { title: "Pembayaran langganan" };

const RESULT_MESSAGES: Record<string, { tone: "success" | "warning" | "danger" | "neutral"; text: string }> = {
  approved: { tone: "success", text: "Pembayaran disetujui dan langganan diperpanjang." },
  already_granted: { tone: "success", text: "Pembayaran ini sudah pernah disetujui; tidak diperpanjang dua kali." },
  expired: { tone: "danger", text: "Tagihan sudah kedaluwarsa, jadi tidak bisa disetujui. Pengguna perlu membuat tagihan baru." },
  not_pending: { tone: "warning", text: "Tagihan tidak lagi menunggu pembayaran." },
  not_found: { tone: "danger", text: "Tagihan tidak ditemukan." },
  rejected: { tone: "neutral", text: "Pembayaran ditolak." },
};

const STATUS_TONE: Record<string, "success" | "danger" | "neutral" | "warning"> = {
  PAID: "success",
  REJECTED: "danger",
  EXPIRED: "neutral",
  CANCELED: "neutral",
  PENDING: "warning",
};

const STATUS_LABEL: Record<string, string> = {
  PAID: "Lunas",
  REJECTED: "Ditolak",
  EXPIRED: "Kedaluwarsa",
  CANCELED: "Dibatalkan",
  PENDING: "Menunggu",
};

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ hasil?: string }>;
}) {
  await requireAdminPage();
  const { hasil } = await searchParams;
  const now = new Date();
  await expireStalePayments(prisma, now);

  const [pending, history] = await Promise.all([
    prisma.payment.findMany({
      where: { status: PAYMENT_STATUS.pending },
      include: { user: { select: { email: true } }, plan: { select: { name: true, code: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.payment.findMany({
      where: { status: { not: PAYMENT_STATUS.pending } },
      include: { user: { select: { email: true } }, plan: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  const result = hasil ? RESULT_MESSAGES[hasil] : null;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Pembayaran langganan</h1>
        <p className="mt-1 text-sm text-muted">
          Cocokkan nominal dan catatan pengirim, lalu setujui atau tolak. Persetujuan aman diklik
          dua kali.
        </p>
      </header>

      {result ? (
        <div
          role="status"
          className={
            result.tone === "danger"
              ? "rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
              : result.tone === "warning"
                ? "rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-ink"
                : "rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink"
          }
        >
          {result.text}
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-ink">Menunggu persetujuan</h2>
          <Badge tone={pending.length > 0 ? "warning" : "neutral"}>{pending.length}</Badge>
        </div>

        {pending.length === 0 ? (
          <div className="card flex flex-col items-center gap-2 px-5 py-10 text-center">
            <Inbox className="h-6 w-6 text-muted" aria-hidden="true" />
            <p className="text-sm font-semibold text-ink">Tidak ada pembayaran yang menunggu</p>
            <p className="text-xs text-muted">
              Tagihan PENDING baru dari pengguna akan muncul di sini.
            </p>
          </div>
        ) : (
          pending.map((payment) => (
            <article key={payment.id} className="card space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{payment.user.email}</p>
                  <p className="text-xs text-muted">
                    {payment.plan.name} · {payment.referenceCode}
                  </p>
                </div>
                <p className="text-base font-bold tabular-nums text-ink">
                  {formatRupiah(payment.amountRupiah)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <dt className="text-muted">Kode unik</dt>
                <dd className="text-right font-medium tabular-nums text-ink">
                  {formatRupiah(payment.uniqueCode)}
                </dd>
                <dt className="text-muted">Dibuat</dt>
                <dd className="text-right text-ink">
                  {formatDateID(payment.createdAt)} {formatTimeID(payment.createdAt)} WIB
                </dd>
                <dt className="text-muted">Batas bayar</dt>
                <dd className="text-right text-ink">
                  {formatTimeID(payment.expiresAt)} WIB
                </dd>
                <dt className="text-muted">Catatan pengirim</dt>
                <dd className="text-right text-ink">
                  {payment.note ? payment.note : <span className="text-muted">—</span>}
                </dd>
              </dl>

              <div className="flex gap-2">
                <form action={approvePaymentAdminAction} className="flex-1">
                  <input type="hidden" name="paymentId" value={payment.id} />
                  <Button type="submit" className="w-full" size="sm">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Setujui
                  </Button>
                </form>
                <form action={rejectPaymentAdminAction} className="flex-1">
                  <input type="hidden" name="paymentId" value={payment.id} />
                  <Button type="submit" variant="outline" className="w-full" size="sm">
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Tolak
                  </Button>
                </form>
              </div>
            </article>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">Riwayat terbaru</h2>
        {history.length === 0 ? (
          <p className="card p-4 text-sm text-muted">Belum ada riwayat pembayaran.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {history.map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{payment.user.email}</p>
                  <p className="text-xs text-muted">
                    {payment.plan.name} · {formatRupiah(payment.amountRupiah)} ·{" "}
                    {formatDateID(payment.createdAt)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {payment.referenceCode}
                  </p>
                </div>
                <Badge tone={STATUS_TONE[payment.status] ?? "neutral"}>
                  {STATUS_LABEL[payment.status] ?? payment.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
