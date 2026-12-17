"use client";

import { useEffect, useRef, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

const POLL_MS = 15_000;

/* Jam berdetak tiap detik lewat store eksternal agar tidak setState di effect. */
let tickNow = 0;
let tickTimer: ReturnType<typeof setInterval> | null = null;
const tickListeners = new Set<() => void>();

function subscribeTick(listener: () => void): () => void {
  tickListeners.add(listener);
  if (tickTimer === null) {
    tickNow = Date.now();
    tickTimer = setInterval(() => {
      tickNow = Date.now();
      tickListeners.forEach((fn) => fn());
    }, 1000);
  }
  return () => {
    tickListeners.delete(listener);
    if (tickListeners.size === 0 && tickTimer !== null) {
      clearInterval(tickTimer);
      tickTimer = null;
      tickNow = 0;
    }
  };
}

function getTickSnapshot(): number {
  return tickNow;
}

function getTickServerSnapshot(): number {
  return 0;
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Hitung mundur tagihan + cek status dari server (router.refresh memanggil
 * ulang server component). Berhenti sendiri setelah kedaluwarsa.
 */
export function PaymentStatus({ expiresAt }: { expiresAt: string }) {
  const router = useRouter();
  const now = useSyncExternalStore(subscribeTick, getTickSnapshot, getTickServerSnapshot);
  const [checking, startTransition] = useTransition();
  const refreshedOnExpiry = useRef(false);
  const target = new Date(expiresAt).getTime();

  const remaining = now === 0 ? null : target - now;
  const expired = remaining !== null && remaining <= 0;

  useEffect(() => {
    if (expired) {
      if (!refreshedOnExpiry.current) {
        refreshedOnExpiry.current = true;
        router.refresh();
      }
      return;
    }
    const id = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [expired, router]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2.5">
      <div className="flex items-center gap-2 text-sm">
        <Clock className="h-4 w-4 text-muted" aria-hidden="true" />
        {expired ? (
          <span className="font-semibold text-danger">Waktu habis — memuat status terbaru…</span>
        ) : (
          <span className="text-muted">
            Sisa waktu{" "}
            <span className="font-semibold tabular-nums text-ink">
              {remaining === null ? "--:--" : formatRemaining(remaining)}
            </span>
          </span>
        )}
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={checking}
        onClick={() => startTransition(() => router.refresh())}
      >
        <RefreshCw className={checking ? "h-4 w-4 animate-spin" : "h-4 w-4"} aria-hidden="true" />
        {checking ? "Memeriksa…" : "Cek status"}
      </Button>
    </div>
  );
}
