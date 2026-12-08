"use client";

import { useState } from "react";
import { Bell, Check, Copy, MessageCircle, Send, Share2, X } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
      return true;
    } catch {
      return false;
    }
  }
}

function CopyButton({ text, label = "Salin" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(text);
        setCopied(ok);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {copied ? "Tersalin" : label}
    </button>
  );
}

export function ShareBillBar({
  text,
  whatsappUrl,
  telegramUrl,
  recipientLinks,
}: {
  text: string;
  whatsappUrl: string;
  telegramUrl: string;
  recipientLinks: { name: string; url: string }[];
}) {
  const [fallbackCopied, setFallbackCopied] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <CopyButton text={text} label="Salin ringkasan" />
        <button
          type="button"
          onClick={async () => {
            if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
              try {
                await navigator.share({ title: "Tagihan patungan", text });
                return;
              } catch {
                /* dibatalkan pengguna */
                return;
              }
            }
            const ok = await copyText(text);
            setFallbackCopied(ok);
            window.setTimeout(() => setFallbackCopied(false), 2200);
          }}
          className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}
        >
          <Share2 className="h-4 w-4" aria-hidden="true" /> Bagikan
        </button>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
        <a
          href={telegramUrl}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}
        >
          <Send className="h-4 w-4" aria-hidden="true" /> Telegram
        </a>
      </div>
      {recipientLinks.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          <span className="self-center text-[11px] text-muted">Kirim langsung:</span>
          {recipientLinks.map((recipient) => (
            <a
              key={recipient.name}
              href={recipient.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
            >
              {recipient.name}
            </a>
          ))}
        </div>
      ) : null}
      {fallbackCopied ? (
        <p role="status" className="text-[11px] font-medium text-brand-strong dark:text-brand">
          Ringkasan disalin — tempel di aplikasi chat pilihanmu.
        </p>
      ) : null}
    </div>
  );
}

export type ReminderTone = "halus" | "tegas" | "terakhir";

export function ReminderButton({
  name,
  phone,
  messages,
}: {
  name: string;
  phone: string | null;
  messages: { tone: ReminderTone; label: string; text: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [tone, setTone] = useState<ReminderTone>("halus");
  const [copied, setCopied] = useState(false);

  const active = messages.find((message) => message.tone === tone) ?? messages[0];
  const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(active.text)}` : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink hover:bg-surface-2"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Ingatkan
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Pengingat untuk ${name}`}
            className="w-full max-w-md space-y-3 rounded-t-2xl bg-surface p-4 sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Pengingat untuk {name}</h3>
                <p className="text-[11px] text-muted">Pilih nada, lalu salin atau kirim lewat WhatsApp.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex gap-1.5">
              {messages.map((message) => (
                <button
                  key={message.tone}
                  type="button"
                  onClick={() => setTone(message.tone)}
                  aria-pressed={tone === message.tone}
                  className={cn(
                    "min-h-9 flex-1 rounded-lg px-2 text-[11px] font-semibold",
                    tone === message.tone ? "bg-brand-soft text-brand-strong dark:text-brand" : "bg-surface-2 text-muted",
                  )}
                >
                  {message.label}
                </button>
              ))}
            </div>

            <p className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-[12px] leading-relaxed text-ink">
              {active.text}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyText(active.text);
                  setCopied(ok);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className={buttonClasses({ variant: "outline", size: "md", className: "flex-1" })}
              >
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? "Tersalin" : "Salin"}
              </button>
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses({ variant: "secondary", size: "md", className: "flex-1" })}
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> Kirim WA
                </a>
              ) : (
                <span className="flex-1 self-center text-[11px] text-muted">Nomor WA belum diisi.</span>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
