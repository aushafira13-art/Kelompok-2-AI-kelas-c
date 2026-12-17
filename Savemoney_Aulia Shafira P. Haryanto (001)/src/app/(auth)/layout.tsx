import Link from "next/link";
import { Wordmark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-strong via-brand to-emerald-400 p-10 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-white/10 blur-2xl"
        />
        <Link href="/" className="relative text-lg font-bold tracking-tight">
          Savemoney
        </Link>
        <div className="relative max-w-sm">
          <p className="text-2xl font-bold leading-snug">
            “Ternyata uang sakuku habis buat jajan kecil yang nggak kucatat.”
          </p>
          <p className="mt-4 text-sm text-white/80">
            Savemoney mencatat yang kecil-kecil, supaya yang besar tidak kaget di akhir bulan.
          </p>
        </div>
        <p className="relative text-xs text-white/70">
          Data keuanganmu tersimpan di database aplikasi ini dan tidak dijual ke pihak ketiga.
        </p>
      </div>

      <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Kembali ke beranda">
            <Wordmark />
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          {children}
        </div>

        <p className="mx-auto max-w-sm text-center text-[11px] leading-relaxed text-muted">
          Savemoney adalah alat bantu dan edukasi, bukan penasihat keuangan. Kami tidak pernah
          menyimpan password dalam bentuk terbaca.
        </p>
      </div>
    </div>
  );
}
