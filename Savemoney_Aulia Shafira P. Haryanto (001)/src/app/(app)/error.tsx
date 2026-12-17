"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] render error:", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="card flex flex-col items-center gap-2 px-5 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <TriangleAlert className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="mt-1 text-base font-semibold text-ink">Ada yang tidak beres</h1>
      <p className="max-w-sm text-sm text-muted">
        Halaman ini gagal dimuat. Datamu tidak hilang — coba muat ulang. Kalau tetap gagal, kembali
        ke beranda.
      </p>
      <Button onClick={reset} variant="outline" size="sm" className="mt-2">
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Coba lagi
      </Button>
    </div>
  );
}
