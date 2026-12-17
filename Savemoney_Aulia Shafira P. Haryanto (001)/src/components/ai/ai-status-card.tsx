"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import type { AiHealthStatus } from "@/lib/ai/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function AiStatusCard({ configured }: { configured: boolean }) {
  const [status, setStatus] = useState<AiHealthStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/health", { cache: "no-store" });
      const data = (await response.json()) as AiHealthStatus & { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Tidak bisa menghubungi layanan AI saat ini.");
        return;
      }
      setStatus(data);
    } catch {
      setError("Koneksi ke server gagal. Periksa jaringan lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const tone =
    status?.status === "ready" ? "success" : status?.status === "unreachable" ? "danger" : "neutral";

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Status layanan AI (Sumopod)</h3>
          <p className="mt-1 text-sm text-muted">
            {status
              ? status.message
              : configured
                ? "Kunci AI terpasang. Tes koneksi untuk memastikan model merespons."
                : "Belum dikonfigurasi. Aplikasi berjalan dengan aturan lokal (fallback)."}
          </p>
        </div>
        <Badge tone={status ? tone : configured ? "brand" : "neutral"}>
          {status?.status === "ready"
            ? "Siap"
            : status?.status === "unreachable"
              ? "Gangguan"
              : configured
                ? "Terpasang"
                : "Mode lokal"}
        </Badge>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted">
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <dt className="font-medium text-ink/70">Model</dt>
          <dd className="truncate">{status?.model ?? "—"}</dd>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <dt className="font-medium text-ink/70">Latensi</dt>
          <dd>{status?.latencyMs != null ? `${status.latencyMs} ms` : "—"}</dd>
        </div>
      </dl>

      {error ? (
        <p role="alert" className="mt-3 flex items-start gap-2 text-xs text-danger">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={check} disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Menguji…" : "Tes koneksi"}
        </Button>
        {status?.status === "ready" ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-strong dark:text-brand">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Terhubung
          </span>
        ) : null}
      </div>
    </div>
  );
}
