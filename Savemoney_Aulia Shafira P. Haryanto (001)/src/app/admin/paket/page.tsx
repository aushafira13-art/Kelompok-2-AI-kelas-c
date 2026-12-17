import type { Metadata } from "next";
import { Package } from "lucide-react";

import { deletePlanAction, updatePlanAction } from "@/lib/actions/plans";
import { listPlansForAdmin } from "@/lib/admin/plans";
import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { formatDateID } from "@/lib/date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";

export const metadata: Metadata = { title: "Paket" };

const RESULT_MESSAGES: Record<string, { tone: "success" | "warning" | "danger"; text: string }> = {
  paket_diperbarui: {
    tone: "success",
    text: "Paket diperbarui dan tercatat di log admin. Tagihan lama tidak berubah.",
  },
  tanpa_perubahan: { tone: "warning", text: "Tidak ada nilai yang berubah; tidak ada log dibuat." },
  sudah_diproses: {
    tone: "warning",
    text: "Aksi ini sudah pernah diproses; tidak ada perubahan ganda.",
  },
  paket_dihapus: { tone: "success", text: "Paket dihapus dan tercatat di log admin." },
  paket_dipakai: {
    tone: "danger",
    text: "Paket sudah pernah dipakai (ada pembayaran/langganan). Nonaktifkan saja, jangan dihapus.",
  },
  paket_tidak_ada: { tone: "danger", text: "Paket tidak ditemukan." },
  tidak_valid: {
    tone: "danger",
    text: "Input tidak valid: harga harus bilangan bulat positif, durasi minimal 1 hari, urutan 0 atau lebih.",
  },
};

export default async function AdminPlansPage({
  searchParams,
}: {
  searchParams: Promise<{ hasil?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const plans = await listPlansForAdmin(prisma);
  const result = sp.hasil ? RESULT_MESSAGES[sp.hasil] : null;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Paket</h1>
        <p className="mt-1 text-sm text-muted">
          Perubahan harga, durasi, urutan, dan status hanya berlaku untuk tagihan baru. Tagihan
          PENDING dan PAID yang sudah ada menyimpan harga &amp; durasinya sendiri. Paket yang sudah
          pernah dipakai tidak bisa dihapus — nonaktifkan saja.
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
                : "rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand-strong dark:text-brand"
          }
        >
          {result.text}
        </div>
      ) : null}

      {plans.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-5 py-10 text-center">
          <Package className="h-6 w-6 text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">Belum ada paket di database.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {plans.map((plan) => {
            const inUse = plan.paymentCount > 0 || plan.subscriptionCount > 0;
            return (
              <li key={plan.id} className="card space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{plan.name}</p>
                    <p className="text-xs text-muted">
                      {plan.code} · {formatRupiah(plan.priceRupiah)} · {plan.durationDays} hari ·
                      urutan {plan.sortOrder}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {plan.paymentCount} pembayaran · {plan.subscriptionCount} langganan · diubah{" "}
                      {formatDateID(plan.updatedAt)}
                    </p>
                  </div>
                  <Badge tone={plan.active ? "brand" : "neutral"}>
                    {plan.active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>

                <form
                  action={updatePlanAction}
                  className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <input type="hidden" name="planId" value={plan.id} />
                  <input type="hidden" name="requestKey" value={crypto.randomUUID()} />

                  <div className="space-y-1">
                    <label
                      htmlFor={`price-${plan.id}`}
                      className="block text-xs font-medium text-muted"
                    >
                      Harga (Rp)
                    </label>
                    <Input
                      id={`price-${plan.id}`}
                      name="priceRupiah"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      required
                      defaultValue={plan.priceRupiah}
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`duration-${plan.id}`}
                      className="block text-xs font-medium text-muted"
                    >
                      Durasi (hari)
                    </label>
                    <Input
                      id={`duration-${plan.id}`}
                      name="durationDays"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      required
                      defaultValue={plan.durationDays}
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`sort-${plan.id}`}
                      className="block text-xs font-medium text-muted"
                    >
                      Urutan
                    </label>
                    <Input
                      id={`sort-${plan.id}`}
                      name="sortOrder"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      required
                      defaultValue={plan.sortOrder}
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`active-${plan.id}`}
                      className="block text-xs font-medium text-muted"
                    >
                      Status
                    </label>
                    <select
                      id={`active-${plan.id}`}
                      name="active"
                      defaultValue={plan.active ? "1" : "0"}
                      className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
                    >
                      <option value="1">Aktif (tampil di /langganan)</option>
                      <option value="0">Nonaktif (disembunyikan)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <Button type="submit" size="sm">
                      Simpan perubahan
                    </Button>
                  </div>
                </form>

                <form
                  action={deletePlanAction}
                  className="flex flex-wrap items-center gap-2 border-t border-line pt-3"
                >
                  <input type="hidden" name="planId" value={plan.id} />
                  <input type="hidden" name="requestKey" value={crypto.randomUUID()} />
                  <Button type="submit" variant="outline" size="sm" disabled={inUse}>
                    Hapus paket
                  </Button>
                  <p className="text-[11px] text-muted">
                    {inUse
                      ? "Sudah pernah dipakai — hanya bisa dinonaktifkan."
                      : "Belum pernah dipakai; boleh dihapus."}
                  </p>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
