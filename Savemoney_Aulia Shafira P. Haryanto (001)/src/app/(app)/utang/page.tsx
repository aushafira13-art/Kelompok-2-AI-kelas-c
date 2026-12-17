import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, HandCoins, Scale } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { listDebts } from "@/lib/queries/debts";
import { listContacts } from "@/lib/queries/splitbill";
import { statusLabel, statusTone } from "@/lib/splitbill/status";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DebtForm, DeleteDebtButton } from "@/components/debts/debt-form";
import { RecordPaymentButton } from "@/components/splitbill/bill-actions";

export const metadata: Metadata = { title: "Utang-Piutang" };

export default async function DebtsPage() {
  const user = await requireOnboardedUser();
  const [ledger, contacts] = await Promise.all([listDebts(user.id), listContacts(user.id)]);

  const { summary } = ledger;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Utang-Piutang</h1>
        <p className="mt-0.5 text-sm text-muted">
          Catatan siapa berutang ke kamu dan sebaliknya. Tagihan split bill masuk otomatis ke sini.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-2">
        <div className="card p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" /> Piutangku
          </p>
          <p className="money mt-1 text-lg font-bold text-ink">{formatRupiah(summary.owedToMe)}</p>
          <p className="text-[11px] text-muted">Orang lain belum bayar</p>
        </div>
        <div className="card p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /> Utangku
          </p>
          <p className="money mt-1 text-lg font-bold text-ink">{formatRupiah(summary.iOwe)}</p>
          <p className="text-[11px] text-muted">Aku belum bayar</p>
        </div>
      </section>

      <section className="card flex items-center justify-between p-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand-strong dark:text-brand">
            <Scale className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] text-muted">Posisi bersih</p>
            <p className="text-sm font-semibold text-ink">
              {summary.net === 0
                ? "Seimbang"
                : summary.net > 0
                  ? `Kamu diuntungkan ${formatRupiah(summary.net)}`
                  : `Kamu minus ${formatRupiah(Math.abs(summary.net))}`}
            </p>
          </div>
        </div>
        <Badge tone={summary.openCount > 0 ? "warning" : "success"}>
          {summary.openCount} belum lunas
        </Badge>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <HandCoins className="h-4 w-4" aria-hidden="true" /> Catat utang manual
        </h2>
        <p className="mt-0.5 mb-3 text-[11px] text-muted">
          Untuk pinjaman di luar split bill, misalnya tiket atau titip beli.
        </p>
        <DebtForm contacts={contacts.map((contact) => ({ id: contact.id, name: contact.name }))} />
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-ink">Belum lunas</h2>
          <span className="text-[11px] text-muted">{ledger.open.length} catatan</span>
        </div>

        {ledger.open.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
            title="Semua bersih"
            description="Tidak ada utang atau piutang yang menggantung. Bagus."
          />
        ) : (
          <ul className="space-y-2">
            {ledger.open.map((debt) => (
              <li key={debt.id} className="card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{debt.contactName}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {debt.direction === "i_owe" ? "Aku utang" : "Dia utang"}
                      {debt.description ? ` · ${debt.description}` : ""}
                      {debt.dueDate
                        ? ` · jatuh tempo ${formatDateID(debt.dueDate, { day: "numeric", month: "short" })}`
                        : ""}
                    </p>
                    {debt.splitBillId ? (
                      <Link
                        href={`/split-bill/${debt.splitBillId}`}
                        className="mt-1 inline-block text-[11px] font-medium text-brand-strong dark:text-brand"
                      >
                        Dari tagihan {debt.splitBillTitle ?? "split bill"}
                      </Link>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="money text-sm font-bold text-ink">{formatRupiah(debt.remaining)}</p>
                    <Badge tone={statusTone(debt.status)} className="mt-1">
                      {statusLabel(debt.status)}
                    </Badge>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <RecordPaymentButton debtId={debt.id} remaining={debt.remaining} label="Catat bayar" />
                  <DeleteDebtButton id={debt.id} label={debt.contactName} />
                  {debt.payments.length > 0 ? (
                    <details className="w-full">
                      <summary className="cursor-pointer text-[11px] text-muted">
                        Riwayat ({debt.payments.length})
                      </summary>
                      <ul className="mt-1 space-y-1">
                        {debt.payments.map((payment) => (
                          <li key={payment.id} className="flex justify-between text-[11px] text-muted">
                            <span>
                              {formatDateID(payment.paidAt, { day: "numeric", month: "short" })}
                              {payment.note ? ` · ${payment.note}` : ""}
                            </span>
                            <span className="money text-ink">{formatRupiah(payment.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {ledger.settled.length > 0 ? (
        <details className="card p-3.5">
          <summary className="cursor-pointer text-sm font-semibold text-ink">
            Sudah lunas ({ledger.settled.length})
          </summary>
          <ul className="mt-2 divide-y divide-line">
            {ledger.settled.map((debt) => (
              <li key={debt.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-ink">{debt.contactName}</p>
                  <p className="truncate text-[11px] text-muted">
                    {debt.description ?? (debt.direction === "i_owe" ? "Utangku" : "Piutangku")}
                  </p>
                </div>
                <span className="money shrink-0 text-[12px] text-muted">{formatRupiah(debt.amount)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className="flex gap-2">
        <Link href="/split-bill" className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}>
          Split bill
        </Link>
        <Link href="/kontak" className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}>
          Kontak
        </Link>
      </div>
    </div>
  );
}
