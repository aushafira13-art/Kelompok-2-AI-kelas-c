import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getCashCloseData, getCashCloses } from "@/lib/queries/business";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { CashCloseForm } from "@/components/business/money-forms";
import { LockedFeature } from "@/components/subscription/locked-feature";

export const metadata: Metadata = { title: "Tutup kasir" };

export default async function TutupKasirPage() {
  const user = await requireOnboardedUser();
  const pro = await isPro(user);
  const [data, history] = await Promise.all([getCashCloseData(user.id), getCashCloses(user.id)]);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Tutup kasir</h1>
        <p className="mt-0.5 text-xs text-muted">
          Cocokkan uang tunai di laci dengan catatan. Selisih tidak dihapus, tetap tersimpan.
        </p>
      </header>

      {!pro ? (
        <LockedFeature feature={PRO_FEATURES.cashClose} title="Tutup kasir" />
      ) : (
        <>
          {data.existing ? (
            <div className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">Sudah ditutup hari ini</p>
                <Badge tone={data.existing.difference === 0 ? "success" : "warning"}>
                  {data.existing.difference === 0
                    ? "Pas"
                    : `${data.existing.difference > 0 ? "Lebih" : "Kurang"} ${formatRupiah(Math.abs(data.existing.difference))}`}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Dihitung {formatRupiah(data.existing.countedCash)} dari seharusnya{" "}
                {formatRupiah(data.existing.expectedCash)}.
              </p>
              <p className="mt-2 text-[11px] text-muted">Simpan ulang untuk mengoreksi, catatan lama ditimpa.</p>
            </div>
          ) : null}

          <section className="card p-4">
            <h2 className="text-sm font-semibold text-ink">Hitung laci</h2>
            <div className="mt-3">
              <CashCloseForm
                cashSales={data.cashSales}
                cashExpenses={data.cashExpenses}
                existing={data.existing ? { countedCash: data.existing.countedCash, difference: data.existing.difference } : null}
              />
            </div>
          </section>
        </>
      )}

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Riwayat</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Belum pernah tutup kasir.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {history.map((close) => (
              <li key={close.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <p className="text-ink">
                    {formatDateID(new Date(`${close.day}T00:00:00+07:00`), {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                  <p className="text-[11px] text-muted">
                    Seharusnya {formatRupiah(close.expectedCash)} · dihitung {formatRupiah(close.countedCash)}
                  </p>
                </div>
                <span
                  className={
                    close.difference === 0 ? "font-semibold text-brand-strong dark:text-brand" : "font-semibold text-danger"
                  }
                >
                  {close.difference === 0 ? "Pas" : formatRupiah(close.difference)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
