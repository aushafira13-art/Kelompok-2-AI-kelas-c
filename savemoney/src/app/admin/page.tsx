import Link from "next/link";
import { CreditCard, History, Inbox, Users, Wallet } from "lucide-react";

import { listRecentAdminActions } from "@/lib/admin/audit";
import { adminActionLabel } from "@/lib/admin/labels";
import { newUserCutoff, paidRevenue } from "@/lib/admin/summary";
import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { formatDateID, formatTimeID, wibMonthRange } from "@/lib/date";
import { PAYMENT_STATUS, expireStalePayments } from "@/lib/payments/payments";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/utils";

function StatCard({
  label,
  value,
  hint,
  icon,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  href?: string;
}) {
  const body = (
    <div className="card flex h-full flex-col gap-2 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className="text-muted" aria-hidden="true">
          {icon}
        </span>
      </div>
      <p className="text-2xl font-bold tabular-nums tracking-tight text-ink">{value}</p>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full rounded-2xl transition-colors hover:brightness-95">
      {body}
    </Link>
  ) : (
    body
  );
}

export default async function AdminHomePage() {
  await requireAdminPage();

  const now = new Date();
  await expireStalePayments(prisma, now);
  const monthStart = wibMonthRange(now).start;

  const [totalUsers, newUsers, proRows, pendingPayments, paidPayments, recentActions] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: newUserCutoff(now) } } }),
      prisma.subscription.findMany({
        where: { endsAt: { gt: now } },
        select: { userId: true },
        distinct: ["userId"],
      }),
      prisma.payment.count({ where: { status: PAYMENT_STATUS.pending } }),
      prisma.payment.findMany({
        where: { status: PAYMENT_STATUS.paid },
        select: { paidAt: true, planPriceRupiah: true, plan: { select: { priceRupiah: true } } },
      }),
      listRecentAdminActions(prisma),
    ]);

  // Pendapatan dihitung dari harga paket, bukan amountRupiah yang memuat kode
  // unik. Pakai snapshot harga saat tagihan dibuat bila ada, supaya perubahan
  // harga paket tidak mengubah pendapatan pembayaran PAID yang lama.
  const revenueRows = paidPayments.map((payment) => ({
    priceRupiah: payment.planPriceRupiah > 0 ? payment.planPriceRupiah : payment.plan.priceRupiah,
    paidAt: payment.paidAt,
  }));
  const revenueMonth = paidRevenue(revenueRows, monthStart);
  const revenueTotal = paidRevenue(revenueRows);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Ringkasan</h1>
        <p className="mt-1 text-sm text-muted">
          Angka dihitung langsung dari D1. Admin tidak melihat data keuangan pribadi pengguna.
        </p>
      </header>

      <section aria-label="Statistik" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Total pengguna"
          value={String(totalUsers)}
          icon={<Users className="h-4 w-4" />}
          href="/admin/pengguna"
        />
        <StatCard
          label="Pengguna baru 7 hari"
          value={String(newUsers)}
          icon={<Users className="h-4 w-4" />}
          href="/admin/pengguna"
        />
        <StatCard
          label="Langganan Pro aktif"
          value={String(proRows.length)}
          icon={<Wallet className="h-4 w-4" />}
          href="/admin/pengguna"
        />
        <StatCard
          label="Pembayaran PENDING"
          value={String(pendingPayments)}
          icon={<CreditCard className="h-4 w-4" />}
          href="/admin/pembayaran"
        />
        <StatCard
          label="Pendapatan bulan ini"
          value={formatRupiah(revenueMonth)}
          hint="Harga paket dari pembayaran PAID bulan ini (WIB)."
          icon={<History className="h-4 w-4" />}
        />
        <StatCard
          label="Pendapatan total"
          value={formatRupiah(revenueTotal)}
          hint="Harga paket dari semua pembayaran PAID."
          icon={<History className="h-4 w-4" />}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">Aktivitas admin terakhir</h2>
        {recentActions.length === 0 ? (
          <div className="card flex flex-col items-center gap-2 px-5 py-8 text-center">
            <Inbox className="h-5 w-5 text-muted" aria-hidden="true" />
            <p className="text-sm text-muted">Belum ada aksi admin yang tercatat.</p>
          </div>
        ) : (
          <ul className="card divide-y divide-line">
            {recentActions.map((action) => (
              <li key={action.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {adminActionLabel(action.action)} ·{" "}
                    {action.targetLabel ?? action.targetEmail ?? action.targetUserId}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{action.note}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {action.adminEmail} · {formatDateID(action.createdAt)}{" "}
                    {formatTimeID(action.createdAt)} WIB
                  </p>
                </div>
                <Badge tone={action.action === "revoke_pro" ? "neutral" : "brand"}>
                  {adminActionLabel(action.action)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
