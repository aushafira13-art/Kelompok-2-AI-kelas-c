import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Plus, Receipt, Users } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { listSplitBills } from "@/lib/queries/splitbill";
import { statusLabel, statusTone } from "@/lib/splitbill/status";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Split Bill" };

export default async function SplitBillPage() {
  const user = await requireOnboardedUser();
  const bills = await listSplitBills(user.id);

  const outstanding = bills.reduce((sum, bill) => sum + bill.remainingAmount, 0);
  const reminderCount = bills.reduce((sum, bill) => sum + bill.reminderCount, 0);

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Split Bill</h1>
          <p className="mt-0.5 text-sm text-muted">
            {bills.length} tagihan · sisa{" "}
            <span className="money font-semibold text-ink">{formatRupiah(outstanding)}</span>
          </p>
        </div>
        <Link href="/split-bill/new" className={buttonClasses({ size: "sm" })}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Baru
        </Link>
      </header>

      {reminderCount > 0 ? (
        <p className="flex items-start gap-2 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm font-medium text-[#8a5a00] dark:text-accent">
          <Bell className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {reminderCount} peserta perlu diingatkan. Buka tagihannya, lalu pakai tombol “Ingatkan”.
        </p>
      ) : null}

      {bills.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
          title="Belum ada tagihan patungan"
          description="Catat acara, pilih peserta, dan biar aplikasi menghitung bagian masing-masing."
          action={
            <Link href="/split-bill/new" className={buttonClasses({ size: "sm" })}>
              Buat split bill
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {bills.map((bill) => (
            <li key={bill.id}>
              <Link
                href={`/split-bill/${bill.id}`}
                className="card flex items-center gap-3 p-3.5 transition-colors hover:bg-surface-2"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong dark:text-brand">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{bill.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {formatDateID(bill.date, { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                    {bill.participantCount} orang · {bill.unpaidCount} belum lunas
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="money text-sm font-bold text-ink">{formatRupiah(bill.remainingAmount)}</p>
                  <div className="mt-1 flex items-center justify-end gap-1">
                    {bill.reminderStage !== "none" ? (
                      <Badge tone="warning">
                        <Bell className="h-3 w-3" aria-hidden="true" />
                        {bill.reminderStage === "h7" ? "H+7" : "H+3"}
                      </Badge>
                    ) : null}
                    <Badge tone={statusTone(bill.status)}>{statusLabel(bill.status)}</Badge>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <Link href="/kontak" className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}>
          <Users className="h-4 w-4" aria-hidden="true" /> Kelola kontak
        </Link>
        <Link href="/utang" className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}>
          Buku utang
        </Link>
      </div>
    </div>
  );
}
