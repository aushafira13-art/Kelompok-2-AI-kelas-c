import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-2 px-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-strong dark:text-brand">
        <Compass className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="mt-2 text-xl font-bold text-ink">Halaman tidak ditemukan</h1>
      <p className="max-w-sm text-sm text-muted">
        Tautan ini mungkin sudah berubah atau belum tersedia. Yuk kembali ke ringkasan keuanganmu.
      </p>
      <Link href="/dashboard" className={buttonClasses({ className: "mt-3" })}>
        Ke beranda
      </Link>
    </div>
  );
}
