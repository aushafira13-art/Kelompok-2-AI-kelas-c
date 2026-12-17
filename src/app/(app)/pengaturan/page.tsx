import type { Metadata } from "next";
import Link from "next/link";
import { Database, Download, LogOut, ShieldCheck, Trash2, User } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { logoutAction } from "@/lib/auth/actions";
import { getAiConfig } from "@/lib/ai/client";
import { getUsageToday } from "@/lib/ai/usage";
import { getCategoriesWithCounts } from "@/lib/queries/transactions";
import { getBudgetSettings } from "@/lib/queries/forecast";
import { getPaymentInfoRaw } from "@/lib/queries/splitbill";
import { getBusinessSettings } from "@/lib/queries/business";
import { getMembership } from "@/lib/subscription/access";
import { formatDateID } from "@/lib/date";
import { parsePaymentInfo } from "@/lib/splitbill/share";
import { formatRupiah } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { AiStatusCard } from "@/components/ai/ai-status-card";
import { AllowanceForm } from "@/components/settings/allowance-form";
import { CategoryManager } from "@/components/settings/category-manager";
import { BudgetForm } from "@/components/settings/budget-form";
import { PaymentInfoForm } from "@/components/settings/payment-info-form";
import { ModeForm } from "@/components/business/mode-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const user = await requireOnboardedUser();
  const ai = getAiConfig();
  const categories = await getCategoriesWithCounts(user.id);
  const aiUsage = await getUsageToday(user.id);
  const budget = await getBudgetSettings(user);
  const paymentInfo = parsePaymentInfo(await getPaymentInfoRaw(user.id));
  const business = await getBusinessSettings(user.id);
  const membership = await getMembership(user);
  const isTrader = business.mode === "pedagang";
  const personal = !isTrader || business.showPersonalTools;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Pengaturan</h1>
        <p className="mt-1 text-sm text-muted">Profil, tampilan, layanan AI, dan data akunmu.</p>
      </header>

      <section className="card flex items-center justify-between gap-3 p-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">Paket langganan</h2>
            <Badge tone={membership.pro ? "brand" : "neutral"}>
              {membership.pro ? "Pro" : "Gratis"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted">
            {membership.pro && membership.endsAt
              ? `Pro aktif sampai ${formatDateID(membership.endsAt)}.`
              : "Paket Gratis — fitur dasar tetap gratis."}
          </p>
        </div>
        <Link href="/langganan" className={buttonClasses({ variant: "outline", size: "sm" })}>
          Lihat paket
        </Link>
      </section>

      <section id="mode" className="card scroll-mt-20 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Mode aplikasi</h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Pedagang dapat beranda usaha dan kasir. Alat pribadi tetap bisa dinyalakan kapan saja.
            </p>
          </div>
          <Badge tone={isTrader ? "brand" : "neutral"}>{isTrader ? "Pedagang" : "Mahasiswa"}</Badge>
        </div>
        <ModeForm
          mode={business.mode}
          businessType={business.businessType}
          showPersonalTools={business.showPersonalTools}
        />
        {isTrader ? (
          <Link
            href="/usaha/profil"
            className="mt-3 inline-flex text-xs font-semibold text-brand-strong dark:text-brand"
          >
            Ubah profil usaha (nama, rekening, QRIS)
          </Link>
        ) : null}
      </section>

      <section className="card p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
            <User className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </div>
        {personal ? (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-surface-2 px-3 py-2.5">
                <dt className="text-muted">Uang saku</dt>
                <dd className="money mt-0.5 font-semibold text-ink">{formatRupiah(user.monthlyIncome)}</dd>
              </div>
              <div className="rounded-xl bg-surface-2 px-3 py-2.5">
                <dt className="text-muted">Tanggal masuk</dt>
                <dd className="mt-0.5 font-semibold text-ink">Tanggal {user.incomeDay}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] text-muted">
              Uang saku dipakai untuk menghitung batas aman harian dan proyeksi di beranda.
            </p>
            <AllowanceForm monthlyIncome={user.monthlyIncome} incomeDay={user.incomeDay} />
          </>
        ) : (
          <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2.5 text-[11px] text-muted">
            Alat pribadi (uang saku, split bill) sedang disembunyikan. Nyalakan lewat mode aplikasi di atas.
          </p>
        )}
      </section>

      {personal ? (
        <section id="anggaran" className="card scroll-mt-20 p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Anggaran per kategori</h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                Opsional. Isi batas bulanan untuk kategori yang ingin kamu jaga, misalnya makan atau jajan.
              </p>
            </div>
            <Badge tone="neutral">Opsional</Badge>
          </div>
          <BudgetForm items={budget.items} period={budget.period} />
        </section>
      ) : null}

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-ink">Kategori</h2>
        <p className="mt-0.5 text-xs text-muted">
          Tambah kategori sendiri, ubah nama/ikon/warna, atau sembunyikan yang tidak dipakai.
        </p>
        <div className="mt-3">
          <CategoryManager categories={categories} />
        </div>
      </section>

      <section id="pembayaran" className="card scroll-mt-20 p-5">
        <h2 className="text-sm font-semibold text-ink">Info pembayaran</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          Rekening atau e-wallet yang ikut disertakan saat kamu membagikan tagihan split bill. Semua kolom
          opsional.
        </p>
        <PaymentInfoForm values={paymentInfo} />
      </section>

      <section className="card flex items-center justify-between p-4">
        <div>
          <p className="text-sm font-semibold text-ink">Tampilan</p>
          <p className="mt-0.5 text-xs text-muted">Ikuti sistem, atau pilih terang/gelap.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">Terang / Gelap</Badge>
          <ThemeToggle className="rounded-xl border border-line" />
        </div>
      </section>

      <AiStatusCard configured={ai.configured} />

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-ink">Pemakaian AI hari ini</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          Dihitung per hari WIB. Kalau kuota habis, pencatatan tetap jalan lewat aturan kata kunci.
        </p>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          {aiUsage.map((row) => (
            <div key={row.feature} className="rounded-xl bg-surface-2 px-3 py-2.5">
              <dt className="text-muted">
                {row.feature === "interpret"
                  ? "Kategorisasi teks & suara"
                  : row.feature === "receipt"
                    ? "Baca struk"
                    : "Penjelasan prediksi"}
              </dt>
              <dd className="money mt-0.5 font-semibold text-ink">
                {row.calls} / {row.quota} panggilan
              </dd>
              <dd className="mt-0.5 text-[11px] text-muted">
                {row.failures} gagal · {(row.tokensIn + row.tokensOut).toLocaleString("id-ID")} token
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck className="h-4 w-4 text-brand-strong dark:text-brand" aria-hidden="true" />
          Keamanan & privasi
        </h2>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
          <li>Password disimpan sebagai hash bcrypt, bukan teks biasa.</li>
          <li>Sesi berupa cookie httpOnly bertanda tangan, berlaku 30 hari.</li>
          <li>Kunci API AI hanya ada di server; tidak pernah dikirim ke browser.</li>
          <li>
            Data struk hanya dikirim ke penyedia AI saat kamu meminta pemrosesan. Baca{" "}
            <Link href="/privasi" className="font-semibold text-brand-strong dark:text-brand">
              halaman privasi
            </Link>
            .
          </li>
        </ul>
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Database className="h-4 w-4 text-brand-strong dark:text-brand" aria-hidden="true" />
          Data kamu
        </h2>
        <p className="mt-1 text-xs text-muted">
          Ekspor dan hapus akun tersedia di Fase 7. Sampai saat itu, data tetap milikmu dan tidak
          dibagikan ke pihak ketiga.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line text-xs font-semibold text-muted opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Ekspor data (segera)
          </button>
          <button
            type="button"
            disabled
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-danger/30 text-xs font-semibold text-danger opacity-60"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hapus akun (segera)
          </button>
        </div>
      </section>

      <form action={logoutAction}>
        <button
          type="submit"
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-semibold text-ink hover:bg-surface-2"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Keluar dari akun
        </button>
      </form>

      <p className="pb-2 text-center text-[11px] leading-relaxed text-muted">
        Savemoney adalah alat bantu dan edukasi, bukan penasihat keuangan. Keputusan finansial tetap
        tanggung jawab pengguna.
      </p>
    </div>
  );
}
