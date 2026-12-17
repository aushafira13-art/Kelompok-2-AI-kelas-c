import type { Metadata } from "next";
import Link from "next/link";
import { Check, Crown } from "lucide-react";

import { startSubscriptionAction } from "@/lib/actions/subscriptions";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { formatDateID } from "@/lib/date";
import { isQrisConfigured } from "@/lib/payments/config";
import { listActivePlans } from "@/lib/payments/payments";
import { getMembership, proFeatureMessage } from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";

export const metadata: Metadata = { title: "Langganan" };

const ERROR_MESSAGES: Record<string, string> = {
  qris: "Pembayaran QRIS belum tersedia di server ini. Admin belum memasang QRIS merchant — coba lagi nanti atau hubungi admin.",
  pending_limit:
    "Kamu masih punya 5 tagihan yang menunggu pembayaran. Selesaikan salah satunya atau tunggu kedaluwarsa (30 menit).",
  no_unique_code: "Nominal unik untuk paket ini sedang penuh. Coba lagi beberapa menit lagi.",
  reference_exhausted: "Gagal membuat kode referensi unik. Coba lagi sebentar lagi.",
  plan_not_found: "Paket tidak ditemukan atau sudah tidak aktif.",
};

const FREE_FEATURES = [
  "Pencatatan transaksi cepat",
  "Split bill",
  "Utang-piutang & kontak",
  "Prediksi uang habis",
  "Kasir & nota",
  "Produk maksimal 20 aktif",
  "Laporan harian",
];

const PRO_FEATURES_LIST = [
  "Semua fitur Gratis",
  "Anggaran acara",
  "Ekspor CSV",
  "Produk tanpa batas",
  "Laporan mingguan & bulanan",
  "Kalkulator HPP",
  "Pre-order",
  "Tutup kasir",
];

function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 space-y-1.5 text-sm text-ink">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong dark:text-brand" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ fitur?: string; error?: string }>;
}) {
  const user = await requireOnboardedUser();
  const { fitur, error } = await searchParams;
  const [membership, plans] = await Promise.all([
    getMembership(user),
    listActivePlans(prisma),
  ]);
  const qrisReady = isQrisConfigured();
  const featureMessage = proFeatureMessage(fitur);
  const errorMessage = error ? ERROR_MESSAGES[error] : null;

  return (
    <div className="space-y-4">
      <header>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Langganan</h1>
          <Badge tone={membership.pro ? "brand" : "neutral"}>
            {membership.pro ? <Crown className="h-3 w-3" aria-hidden="true" /> : null}
            {membership.pro ? "Pro" : "Gratis"}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted">
          Paket Gratis untuk kebutuhan dasar. Paket Pro membuka fitur usaha dan mahasiswa yang lebih
          lengkap.
        </p>
      </header>

      {featureMessage ? (
        <div
          role="status"
          className="rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-ink"
        >
          <p className="font-semibold">Fitur Pro terkunci</p>
          <p className="mt-0.5 text-muted">{featureMessage}</p>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {errorMessage}
        </div>
      ) : null}

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-ink">Status langganan saat ini</h2>
        {membership.pro && membership.endsAt ? (
          <p className="mt-1 text-sm text-muted">
            Paket Pro aktif sampai{" "}
            <span className="font-semibold text-ink">{formatDateID(membership.endsAt)}</span>.
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">
            Kamu memakai paket Gratis. Data yang sudah ada tetap aman; fitur Pro yang terkunci
            diarahkan ke halaman ini.
          </p>
        )}
        {!qrisReady ? (
          <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
            Pembayaran QRIS belum tersedia di server ini, jadi tombol berlangganan dinonaktifkan
            dulu. Fitur yang sudah ada tetap bisa dipakai seperti biasa.
          </p>
        ) : null}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <section className="card flex flex-col p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">Gratis</h2>
            {!membership.pro ? <Badge tone="neutral">Paket saat ini</Badge> : null}
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{formatRupiah(0)}</p>
          <p className="text-xs text-muted">Selamanya</p>
          <FeatureList items={FREE_FEATURES} />
          <p className="mt-auto pt-4 text-xs text-muted">
            Mode mahasiswa dasar dan usaha dasar tetap bisa dipakai tanpa bayar.
          </p>
        </section>

        {plans.map((plan) => (
          <section key={plan.id} className="card flex flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">{plan.name}</h2>
              {membership.pro ? <Badge tone="brand">Pro</Badge> : null}
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
              {formatRupiah(plan.priceRupiah)}
            </p>
            <p className="text-xs text-muted">{plan.durationDays} hari</p>
            <FeatureList items={PRO_FEATURES_LIST} />
            <form action={startSubscriptionAction} className="mt-auto pt-4">
              <input type="hidden" name="planCode" value={plan.code} />
              <Button type="submit" className="w-full" disabled={!qrisReady}>
                {membership.pro ? "Perpanjang" : "Berlangganan"}
              </Button>
            </form>
          </section>
        ))}
      </div>

      {plans.length === 0 ? (
        <p className="text-sm text-muted">Belum ada paket Pro yang aktif di database.</p>
      ) : null}

      <p className="text-xs text-muted">
        Setelah menekan berlangganan, kamu mendapat tagihan QRIS dengan nominal unik dan batas waktu
        30 menit. Langganan aktif setelah admin menyetujui pembayaran.{" "}
        <Link href="/pengaturan" className="font-semibold text-brand-strong dark:text-brand">
          Kembali ke pengaturan
        </Link>
      </p>
    </div>
  );
}
