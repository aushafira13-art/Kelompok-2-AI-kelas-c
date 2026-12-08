"use client";

import { useState } from "react";
import { Check, Copy, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReceiptActions({ text, waLink }: { text: string; waLink: string | null }) {
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ text });
        setShared(true);
        setTimeout(() => setShared(false), 2000);
        return;
      } catch {
        // dibatalkan pengguna
      }
    }
    await copy();
  }

  return (
    <div className="print:hidden">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={copy}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? "Tersalin" : "Salin nota"}
        </Button>
        <Button size="sm" variant="outline" onClick={share}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {shared ? "Terbagi" : "Bagikan"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Cetak
        </Button>
        {waLink ? (
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-2"
          >
            WhatsApp
          </a>
        ) : null}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Nota disalin/dibagikan manual. Aplikasi tidak mengirim pesan otomatis.
      </p>
    </div>
  );
}
