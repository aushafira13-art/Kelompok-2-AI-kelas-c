import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, QrCode, RefreshCw } from "lucide-react";

import { recreatePaymentAction } from "@/lib/actions/subscriptions";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { formatDateID, formatTimeID } from "@/lib/date";
import { isQrisConfigured } from "@/lib/payments/config";
import {
  expireStalePayments,
  getActiveSubscription,
  isPaymentExpired,
  PAYMENT_STATUS,
} from "@/lib/payments/payments";
import { renderQrSvg } from "@/lib/payments/qr-svg";
import { PaymentNoteForm } from "@/components/subscription/payment-note-form";
import { PaymentStatus } from "@/components/subscription/payment-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";

export const metadata: Metadata = { title: "Bayar langganan" };

const STATUS_LABEL: Record<string, { label: string; tone: "warning" | "success" | "danger" | "neutral" }> = {
  PENDING: { label: "Menunggu pembayaran", tone: "warning" },
  PAID: { label: "Lunas", tone: "success" },
  REJECTED: { label: "Ditolak", tone: "danger" },
  EXPIRED: { label: "Kedaluwarsa", tone: "neutral" },
  CANCELED: { label: "Dibatalkan", tone: "neutral" },
};

export default async function PaySubscriptionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireOnboardedUser();
  const { id } = await params;
  const now = new Date();

  const loadPayment = () =>
    prisma.payment.findFirst({ where: { id, userId: user.id }, include: { plan: true } });

  let payment = await loadPayment();
  if (!payment) notFound();

  if (isPaymentExpired(payment, now)) {
    await expireStalePayments(prisma, now, user.id);
    payment = await loadPayment();
    if (!payment) notFound();
  }

  const qrisReady = isQrisConfigured();
  const isPending = payment.status === PAYMENT_STATUS.pending;
  const status = STATUS_LABEL[payment.status] ?? { label: payment.status, tone: "neutral" as const };
  const subscription =
    payment.status === PAYMENT_STATUS.paid
      ? await getActiveSubscription(prisma, user.id, now)
      : null;

  const qrSvg = isPending && qrisReady ? renderQrSvg(payment.qrisPayload) : null;
  const canRecreate =
    payment.status === PAYMENT_STATUS.expired ||
    payment.status === PAYMENT_STATUS.rejected ||
    payment.status === PAYMENT_STATUS.canceled;

  return (
    <div className="space-y-4">
      <header>
        <Link
          href="/langganan"
          className="text-xs font-semibold text-brand-strong dark:text-brand"
        >
          ← Kembali ke paket
        </Link>
        <div className="mt-1 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Bayar langganan</h1>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted">
          Paket {payment.plan.name} · Kode referensi{" "}
          <span className="font-semibold text-ink">{payment.referenceCode}</span>
        </p>
      </header>

      <section className="card space-y-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Total bayar</p>
            <p className="mt-0.5 text-3xl font-bold tracking-tight text-ink">
              {formatRupiah(payment.amountRupiah)}
            </p>
            <p className="mt-1 text-xs text-muted">
              termasuk kode unik {formatRupiah(payment.uniqueCode)} — bayar tepat sampai 3 digit
              terakhir agar mudah dicocokkan.
            </p>
          </div>
          <div className="shrink-0 text-right text-xs text-muted">
            <p>Dibuat {formatDateID(payment.createdAt)}</p>
            <p>{formatTimeID(payment.createdAt)} WIB</p>
          </div>
        </div>

        {isPending && !qrisReady ? (
          <div role="status" className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4">
            <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-ink">Pembayaran QRIS belum tersedia</p>
              <p className="mt-0.5 text-muted">
                Admin belum memasang QRIS merchant di server ini, jadi tagihan ini belum bisa
                ditampilkan QR-nya. Coba lagi nanti atau hubungi admin; tidak ada dana yang
                tertarik.
              </p>
            </div>
          </div>
        ) : null}

        {isPending && qrSvg ? (
          <>
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white p-4">
              <div
                className="w-full max-w-[260px] [&>svg]:h-auto [&>svg]:w-full"
                role="img"
                aria-label={`QRIS pembayaran ${payment.referenceCode}`}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className="text-center text-xs text-muted">
                Scan dengan aplikasi bank atau e-wallet yang mendukung QRIS.
              </p>
            </div>

            <PaymentStatus expiresAt={payment.expiresAt.toISOString()} />

            <div className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-muted">
              <p className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Bayar sebelum {formatTimeID(payment.expiresAt)} WIB ({formatDateID(payment.expiresAt)}).
                Status di halaman ini dicek ulang dari server setiap 15 detik.
              </p>
            </div>

            <PaymentNoteForm paymentId={payment.id} note={payment.note} />
          </>
        ) : null}

        {payment.status === PAYMENT_STATUS.paid ? (
          <div className="flex items-start gap-3 rounded-2xl bg-brand-soft p-4">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong dark:text-brand"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold text-ink">Pembayaran disetujui</p>
              <p className="mt-0.5 text-muted">
                {subscription
                  ? `Langganan Pro aktif sampai ${formatDateID(subscription.endsAt)}.`
                  : "Langganan sudah tercatat. Buka halaman Langganan untuk melihat status terbaru."}
              </p>
              <Link
                href="/langganan"
                className="mt-2 inline-flex text-xs font-semibold text-brand-strong dark:text-brand"
              >
                Lihat paket langganan
              </Link>
            </div>
          </div>
        ) : null}

        {payment.status === PAYMENT_STATUS.rejected ? (
          <div className="flex items-start gap-3 rounded-2xl bg-danger-soft p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-ink">Pembayaran ditolak admin</p>
              <p className="mt-0.5 text-muted">
                Nominal atau bukti bayar tidak cocok. Kamu bisa membuat tagihan baru dengan nominal
                unik yang baru.
              </p>
            </div>
          </div>
        ) : null}

        {payment.status === PAYMENT_STATUS.expired || payment.status === PAYMENT_STATUS.canceled ? (
          <div className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold text-ink">
                {payment.status === PAYMENT_STATUS.expired
                  ? "Tagihan kedaluwarsa"
                  : "Tagihan dibatalkan"}
              </p>
              <p className="mt-0.5 text-muted">
                Batas waktu 30 menit sudah lewat. Buat ulang tagihan untuk mendapat QR dan nominal
                unik yang baru.
              </p>
            </div>
          </div>
        ) : null}

        {canRecreate ? (
          <form action={recreatePaymentAction}>
            <input type="hidden" name="paymentId" value={payment.id} />
            <Button type="submit" className="w-full" disabled={!qrisReady}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Buat ulang tagihan
            </Button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
