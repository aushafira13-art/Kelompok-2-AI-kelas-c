import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  LineChart,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wordmark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatRupiah } from "@/lib/utils";

const features = [
  {
    icon: Receipt,
    title: "Catat 3 ketukan",
    body: "Ketik “bakso 15rb”, ngomong, atau foto struk. AI mengisi nominal, kategori, dan tanggal.",
  },
  {
    icon: LineChart,
    title: "Prediksi uang saku",
    body: "Tahu kapan uangmu habis, berapa batas aman per hari, dan pengingat sebelum kritis.",
  },
  {
    icon: Users,
    title: "Split bill & utang",
    body: "Bagi tagihan rata atau per item, lalu kirim ringkasan lewat WhatsApp sekali ketuk.",
  },
  {
    icon: Calculator,
    title: "HPP & anggaran acara",
    body: "Hitung harga jual produk UMKM dan anggaran seminar/buka bersama tanpa spreadsheet.",
  },
];

export default async function LandingPage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <Wordmark />
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            {user ? (
              <Link href="/dashboard" className={buttonClasses({ size: "md" })}>
                Buka dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonClasses({ variant: "ghost", size: "md", className: "hidden sm:inline-flex" })}
                >
                  Masuk
                </Link>
                <Link href="/register" className={buttonClasses({ size: "md" })}>
                  Daftar gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 -right-24 h-72 w-72 rounded-full bg-brand/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-40 -left-24 h-64 w-64 rounded-full bg-accent/15 blur-3xl"
          />
          <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
            <div className="animate-rise">
              <Badge tone="brand" className="mb-4">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Dibuat untuk mahasiswa Indonesia
              </Badge>
              <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-5xl">
                Uang sakumu aman
                <br />
                <span className="bg-gradient-to-r from-brand-strong to-brand bg-clip-text text-transparent dark:from-brand dark:to-emerald-200">
                  sampai akhir bulan.
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
                Savemoney mencatat pengeluaran dalam tiga ketukan, memprediksi kapan uangmu habis,
                dan membantu bagi tagihan bareng teman. Tanpa ribet, tanpa bahasa bank.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className={buttonClasses({ size: "lg", className: "w-full sm:w-auto" })}>
                  Mulai gratis
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className={buttonClasses({ variant: "outline", size: "lg", className: "w-full sm:w-auto" })}
                >
                  Masuk ke akun demo
                </Link>
              </div>
              <p className="mt-3 text-xs text-muted">
                Akun demo: <span className="font-medium text-ink">demo@savemoney.id</span> ·{" "}
                <span className="font-medium text-ink">demo1234</span>
              </p>
            </div>

            <div className="animate-rise" aria-hidden="true">
              <div className="card relative mx-auto w-full max-w-sm p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted">
                    <Wallet className="h-4 w-4" />
                    Sisa uang November
                  </div>
                  <Badge tone="warning">Hemat</Badge>
                </div>
                <p className="money mt-3 text-3xl font-extrabold text-ink">{formatRupiah(742000)}</p>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full w-[52%] rounded-full bg-gradient-to-r from-brand to-emerald-400" />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-muted">
                  <span>Terpakai Rp 558.000</span>
                  <span>Uang saku Rp 1.300.000</span>
                </div>

                <div className="mt-5 space-y-2">
                  {[
                    { icon: "🍜", name: "Bakso Pak Kumis", amount: 15000, tone: "Hari ini" },
                    { icon: "🛵", name: "Ojek ke kampus", amount: 12000, tone: "Hari ini" },
                    { icon: "📶", name: "Paket data 25GB", amount: 65000, tone: "Kemarin" },
                  ].map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between rounded-xl bg-surface-2/70 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-sm">
                          {row.icon}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-ink">{row.name}</p>
                          <p className="text-[10px] text-muted">{row.tone}</p>
                        </div>
                      </div>
                      <span className="money text-xs font-semibold text-ink">
                        {formatRupiah(row.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-accent/30 bg-accent-soft/70 px-3 py-2.5 text-[11px] text-[#7a5200] dark:text-accent">
                  Prediksi: uangmu cukup sampai <strong>30 November</strong>. Batas aman Rp 35.000/hari.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="card p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-strong dark:text-brand">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-3 text-[15px] font-semibold text-ink">{feature.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{feature.body}</p>
                </div>
              );
            })}
          </div>

          <div className="card mt-3 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Cek tawaran investasi sebelum setor</h2>
                <p className="mt-1 text-sm text-muted">
                  Kami menandai tanda bahaya, tapi keputusan akhir tetap verifikasi di OJK (157) dan
                  Satgas Pasti. Savemoney tidak pernah menyatakan sebuah platform “pasti aman”.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-8 text-xs text-muted sm:px-6">
          <p className="font-semibold text-ink">Savemoney</p>
          <p>
            Alat bantu pencatatan dan edukasi keuangan, bukan penasihat keuangan. Semua keputusan
            finansial tetap tanggung jawab pengguna.
          </p>
          <p>© {new Date().getFullYear()} Savemoney · Zona waktu WIB · Mata uang Rupiah</p>
        </div>
      </footer>
    </div>
  );
}
