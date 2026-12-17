import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarRange, Download, PencilLine, Ticket, Users } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getEventBudget, listEventBudgets } from "@/lib/queries/eventbudget";
import { EVENT_BUDGET_TEMPLATES } from "@/lib/eventbudget/templates";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { isPro, PRO_FEATURES, proFeatureMessage } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { EventBudgetEditor } from "@/components/eventbudget/budget-editor";
import { DeleteBudgetButton } from "@/components/eventbudget/delete-budget-button";

export const metadata: Metadata = { title: "Anggaran Acara" };

export default async function EventBudgetPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireOnboardedUser();
  if (user.mode !== "mahasiswa") redirect("/dashboard");

  const query = await searchParams;
  const rawId = query.id;
  const editId = Array.isArray(rawId) ? rawId[0] : rawId;
  const pro = await isPro(user);
  if (editId && !pro) redirect(`/langganan?fitur=${PRO_FEATURES.eventBudget}`);

  const [budgets, editing] = await Promise.all([
    listEventBudgets(user.id),
    editId ? getEventBudget(user.id, editId) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Anggaran Acara</h1>
        <p className="mt-0.5 text-sm text-muted">
          Hitung total biaya seminar, buka bersama, atau kepanitiaan — lengkap dengan dana cadangan dan
          harga tiket minimum agar impas.
        </p>
      </header>

      {editing ? (
        <section className="card flex items-center justify-between gap-3 p-3.5">
          <div>
            <p className="text-[11px] text-muted">Sedang mengedit</p>
            <p className="text-sm font-semibold text-ink">{editing.name}</p>
          </div>
          <Link href="/anggaran-acara" className={buttonClasses({ variant: "outline", size: "md" })}>
            Batal
          </Link>
        </section>
      ) : null}

      {!editing && budgets.length > 0 ? (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold text-ink">Anggaran tersimpan</h2>
          <ul className="space-y-2">
            {budgets.map((budget) => (
              <li key={budget.id} className="card p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{budget.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <CalendarRange className="h-3 w-3" aria-hidden="true" /> {budget.eventType}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" aria-hidden="true" /> {budget.participants} peserta
                      </span>
                      <span>{formatDateID(budget.createdAt)}</span>
                    </p>
                  </div>
                  <Badge tone="neutral">cadangan {budget.reservePercent}%</Badge>
                </div>

                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div>
                    <dt className="text-muted">Total</dt>
                    <dd className="money font-semibold text-ink">{formatRupiah(budget.totals.total)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Per peserta</dt>
                    <dd className="money font-semibold text-ink">{formatRupiah(budget.totals.perParticipant)}</dd>
                  </div>
                  <div className="col-span-2 flex items-center gap-1 text-muted">
                    <Ticket className="h-3 w-3" aria-hidden="true" /> Tiket minimum{" "}
                    <span className="money font-medium text-ink">{formatRupiah(budget.totals.ticketPrice)}</span>
                  </div>
                </dl>

                <div className="mt-2 flex items-center gap-1">
                  {pro ? (
                    <>
                      <Link
                        href={`/anggaran-acara?id=${budget.id}`}
                        className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
                      >
                        <PencilLine className="h-4 w-4" aria-hidden="true" /> Edit
                      </Link>
                      <a
                        href={`/anggaran-acara/${budget.id}/csv`}
                        className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}
                      >
                        <Download className="h-4 w-4" aria-hidden="true" /> CSV
                      </a>
                    </>
                  ) : null}
                  <DeleteBudgetButton id={budget.id} name={budget.name} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!editing && budgets.length === 0 ? (
        <EmptyState
          title="Belum ada anggaran acara"
          description="Mulai dari template di bawah atau isi komponen biaya sendiri. Semua angka dihitung otomatis."
        />
      ) : null}

      {pro ? (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold text-ink">
            {editing ? "Edit anggaran" : "Buat anggaran baru"}
          </h2>
          <EventBudgetEditor budget={editing} templates={EVENT_BUDGET_TEMPLATES} />
        </section>
      ) : (
        <section className="card space-y-2 p-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">Buat anggaran baru</h2>
            <Badge tone="warning">Pro</Badge>
          </div>
          <p className="text-xs text-muted">{proFeatureMessage(PRO_FEATURES.eventBudget)}</p>
          <Link
            href="/langganan"
            className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
          >
            Lihat paket Pro
          </Link>
        </section>
      )}
    </div>
  );
}
