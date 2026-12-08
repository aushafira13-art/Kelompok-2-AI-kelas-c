import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bell, CheckCircle2, Info, Settings, Users } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getPaymentInfoRaw, getSplitBill } from "@/lib/queries/splitbill";
import {
  buildBillText,
  buildParticipantBillText,
  hasPaymentInfo,
  parsePaymentInfo,
  telegramShareLink,
  whatsappLink,
} from "@/lib/splitbill/share";
import { buildReminderMessage, REMINDER_TONES, reminderStage, stageLabel } from "@/lib/splitbill/reminders";
import { statusLabel, statusTone } from "@/lib/splitbill/status";
import { formatDateID, formatTimeID } from "@/lib/date";
import { formatRupiah, initials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { DeleteBillButton, RecordPaymentButton } from "@/components/splitbill/bill-actions";
import { ReminderButton, ShareBillBar } from "@/components/splitbill/share-buttons";

export const metadata: Metadata = { title: "Detail split bill" };

export default async function SplitBillDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireOnboardedUser();
  const { id } = await params;
  const query = await searchParams;

  const [bill, paymentRaw] = await Promise.all([getSplitBill(user.id, id), getPaymentInfoRaw(user.id)]);
  if (!bill) notFound();

  const paymentInfo = parsePaymentInfo(paymentRaw);
  const host = bill.participants.find((participant) => participant.isHost) ?? bill.participants[0];
  const hostName = host?.name ?? user.name;
  const dateLabel = formatDateID(bill.date, { day: "numeric", month: "long", year: "numeric" });
  const now = new Date();

  const billText = buildBillText({
    title: bill.title,
    dateLabel,
    hostName,
    total: bill.totalAmount,
    participants: bill.participants.map((participant) => ({
      name: participant.name,
      amount: participant.shareAmount,
    })),
    paymentInfo,
    note: bill.note,
  });

  const recipientLinks = bill.participants
    .filter((participant) => !participant.isHost && participant.phone)
    .map((participant) => ({
      name: participant.name,
      url:
        whatsappLink(
          participant.phone,
          buildParticipantBillText({
            name: participant.name,
            title: bill.title,
            dateLabel,
            amount: participant.shareAmount,
            hostName,
            paymentInfo,
          }),
        ) ?? "",
    }))
    .filter((recipient) => recipient.url.length > 0);

  const justCreated = query.status === "baru";

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-2">
        <Link
          href="/split-bill"
          aria-label="Kembali ke daftar split bill"
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight text-ink">{bill.title}</h1>
          <p className="text-xs text-muted">
            {dateLabel} · dibayar dulu oleh {hostName} · {bill.splitMode === "items" ? "per item" : "bagi rata"}
          </p>
        </div>
        <DeleteBillButton id={bill.id} title={bill.title} />
      </header>

      {justCreated ? (
        <p className="flex items-start gap-2 rounded-xl bg-brand-soft px-3.5 py-2.5 text-sm font-medium text-brand-strong dark:text-brand">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Tagihan tersimpan dan piutang tiap peserta sudah masuk buku utang.
        </p>
      ) : null}

      <section className="card space-y-2 p-4 sm:p-5">
        <dl className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="money text-ink">{formatRupiah(bill.subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">Pajak {bill.taxPercent}%</dt>
            <dd className="money text-ink">{formatRupiah(bill.taxAmount)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">Service {bill.servicePercent}%</dt>
            <dd className="money text-ink">{formatRupiah(bill.serviceAmount)}</dd>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-2 text-base font-bold">
            <dt className="text-ink">Total</dt>
            <dd className="money text-ink">{formatRupiah(bill.totalAmount)}</dd>
          </div>
        </dl>
        {bill.note ? <p className="text-[11px] text-muted">{bill.note}</p> : null}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Users className="h-4 w-4" aria-hidden="true" /> Peserta
          </h2>
          <span className="text-[11px] text-muted">{bill.participants.length} orang</span>
        </div>

        <ul className="space-y-2">
          {bill.participants.map((participant) => {
            const stage = reminderStage({
              createdAt: bill.date,
              now,
              amount: participant.shareAmount,
              paidAmount: participant.paidAmount,
            });
            const stageText = stageLabel(stage.stage, stage.ageDays);
            const messages = REMINDER_TONES.map((tone) => ({
              tone: tone.value,
              label: tone.label,
              text: buildReminderMessage({
                tone: tone.value,
                name: participant.name,
                title: bill.title,
                dateLabel,
                amount: participant.shareAmount,
                paidAmount: participant.paidAmount,
                hostName,
                paymentInfo,
                ageDays: stage.ageDays,
              }),
            }));

            return (
              <li key={participant.id} className="card p-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-ink">
                    {initials(participant.name) || "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {participant.name}
                      {participant.isHost ? <span className="ml-1 text-[11px] text-muted">(kamu)</span> : null}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Bagian {formatRupiah(participant.shareAmount)}
                      {participant.paidAmount > 0 && participant.remaining > 0
                        ? ` · sudah ${formatRupiah(participant.paidAmount)}`
                        : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="money text-sm font-bold text-ink">{formatRupiah(participant.remaining)}</p>
                    <Badge tone={statusTone(participant.status)} className="mt-1">
                      {statusLabel(participant.status)}
                    </Badge>
                  </div>
                </div>

                {!participant.isHost && participant.status !== "paid" ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <ReminderButton name={participant.name} phone={participant.phone} messages={messages} />
                    {stageText ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-danger">
                        <Bell className="h-3 w-3" aria-hidden="true" /> {stageText}
                      </span>
                    ) : null}
                    {participant.debtId ? (
                      <RecordPaymentButton debtId={participant.debtId} remaining={participant.remaining} />
                    ) : null}
                  </div>
                ) : null}

                {participant.payments.length > 0 ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[11px] font-medium text-muted">
                      Riwayat pelunasan ({participant.payments.length})
                    </summary>
                    <ul className="mt-1.5 space-y-1">
                      {participant.payments.map((payment) => (
                        <li key={payment.id} className="flex items-center justify-between text-[11px] text-muted">
                          <span>
                            {formatDateID(payment.paidAt, { day: "numeric", month: "short" })} ·{" "}
                            {formatTimeID(payment.paidAt)}
                            {payment.note ? ` · ${payment.note}` : ""}
                          </span>
                          <span className="money font-medium text-ink">{formatRupiah(payment.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {bill.items.length > 0 ? (
        <section className="card p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-ink">Item</h2>
          <ul className="mt-2 space-y-2">
            {bill.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-ink">{item.name}</p>
                  <p className="truncate text-[11px] text-muted">{item.participantNames.join(", ")}</p>
                </div>
                <span className="money shrink-0 font-medium text-ink">{formatRupiah(item.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-semibold text-ink">Bagikan tagihan</h2>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Ringkasan di bawah bisa disalin atau dikirim lewat WhatsApp/Telegram. Aplikasi tidak mengirim
            pesan otomatis — kamu yang menekan tombol kirim.
          </p>
        </div>

        {hasPaymentInfo(paymentInfo) ? (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-[11px] text-muted">
            Info pembayaran dari Pengaturan ikut disertakan di ringkasan.
          </p>
        ) : (
          <Link
            href="/pengaturan#pembayaran"
            className="flex items-start gap-2 rounded-xl bg-accent-soft px-3 py-2 text-[11px] font-medium text-[#8a5a00] dark:text-accent"
          >
            <Settings className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Belum ada rekening/e-wallet. Isi di Pengaturan supaya teman tahu harus transfer ke mana.
          </Link>
        )}

        <ShareBillBar
          text={billText}
          whatsappUrl={`https://wa.me/?text=${encodeURIComponent(billText)}`}
          telegramUrl={telegramShareLink(billText)}
          recipientLinks={recipientLinks}
        />

        <details>
          <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-muted">
            <Info className="h-3 w-3" aria-hidden="true" /> Lihat teks ringkasan
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-[11px] leading-relaxed text-ink">
            {billText}
          </pre>
        </details>
      </section>

      <Link href="/utang" className={buttonClasses({ variant: "outline", size: "md", className: "w-full" })}>
        Lihat buku utang-piutang
      </Link>
    </div>
  );
}
