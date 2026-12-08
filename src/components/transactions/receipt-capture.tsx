"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, TriangleAlert, X } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type ReceiptApplyPayload = {
  store: string | null;
  date: string;
  total: number | null;
  items: { name: string; amount: number | null }[];
  note: string;
};

type ReceiptDraftResponse = {
  store: string | null;
  date: string;
  total: number | null;
  items: { name: string; amount: number | null }[];
  confidence: number;
  needsConfirmation: boolean;
};

const MAX_DIMENSION = 1400;
const TARGET_DATA_URL_CHARS = 900_000;

/** Kecilkan foto di klien supaya unggahan ringan dan biaya vision tetap rendah. */
async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas tidak tersedia");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  let quality = 0.72;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > TARGET_DATA_URL_CHARS && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

export function ReceiptCapture({
  onApply,
  visionConfigured = true,
}: {
  onApply: (payload: ReceiptApplyPayload) => void;
  visionConfigured?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReceiptDraftResponse | null>(null);
  const [store, setStore] = useState("");
  const [date, setDate] = useState("");
  const [total, setTotal] = useState("");
  const [itemsText, setItemsText] = useState("");

  function reset() {
    setDraft(null);
    setError(null);
    setNotice(null);
    setStore("");
    setDate("");
    setTotal("");
    setItemsText("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      const imageDataUrl = await compressImage(file);
      const response = await fetch("/api/ai/receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl }),
      });
      const data = (await response.json()) as
        | { ok: true; receipt: ReceiptDraftResponse; notice: string | null }
        | { ok: false; message?: string; code?: string };

      if (!response.ok || !("ok" in data) || data.ok !== true) {
        setError(("message" in data && data.message) || "Foto struk belum bisa dibaca. Isi manual dulu, ya.");
        return;
      }

      const receipt = data.receipt;
      setDraft(receipt);
      setNotice(data.notice);
      setStore(receipt.store ?? "");
      setDate(receipt.date);
      setTotal(receipt.total != null ? String(receipt.total) : "");
      setItemsText(
        receipt.items.map((item) => `${item.name}${item.amount != null ? ` ${item.amount}` : ""}`).join("\n"),
      );
    } catch {
      setError("Gagal memproses foto di perangkat ini. Coba foto lain atau isi manual.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function apply() {
    if (!draft) return;
    const items = itemsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const match = line.match(/^(.*?)\s+(\d[\d.,]*)$/);
        const name = (match?.[1] ?? line).trim().slice(0, 60);
        const amount = match ? Number(match[2].replace(/[.,]/g, "")) : null;
        return { name, amount: Number.isFinite(amount) && (amount ?? 0) > 0 ? amount : null };
      })
      .filter((item) => item.name.length > 0);

    const totalNumber = Number(total.replace(/[^\d]/g, ""));

    onApply({
      store: store.trim() || null,
      date: date || draft.date,
      total: Number.isFinite(totalNumber) && totalNumber > 0 ? totalNumber : draft.total,
      items,
      note: items.map((item) => item.name).join(", ").slice(0, 200),
    });
    reset();
  }

  return (
    <section className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Camera className="h-4 w-4 text-brand-strong dark:text-brand" aria-hidden="true" />
            Foto struk
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Foto dikompres di HP-mu, dibaca sekali, lalu langsung dibuang. Tidak disimpan di server.
          </p>
          {!visionConfigured ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
              Pembacaan struk lewat AI belum aktif (AI_MODEL_VISION belum diisi). Isi nominal dan
              kategori secara manual dulu, ya.
            </p>
          ) : null}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || !visionConfigured}
          className={buttonClasses({ variant: "outline", size: "sm", className: "shrink-0" })}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Camera className="h-4 w-4" aria-hidden="true" />
          )}
          {busy ? "Membaca…" : draft ? "Foto ulang" : "Ambil foto"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="mt-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 px-3.5 py-3 text-xs leading-relaxed text-ink">
          <p className="flex items-start gap-2">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <span>{error}</span>
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-2 font-semibold text-brand-strong underline-offset-2 hover:underline dark:text-brand"
          >
            Isi manual saja
          </button>
        </div>
      ) : null}

      {draft ? (
        <div className="mt-3 space-y-3 rounded-xl border border-line bg-surface-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">
              Cek hasil bacaan{" "}
              <span className={cn("font-normal", draft.needsConfirmation ? "text-amber-700 dark:text-amber-300" : "text-muted")}>
                · keyakinan {Math.round(draft.confidence * 100)}%
              </span>
            </p>
            <button
              type="button"
              onClick={reset}
              aria-label="Tutup hasil struk"
              className="rounded-full p-1 text-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {notice ? <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">{notice}</p> : null}

          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Toko" htmlFor="receipt-store">
              <Input
                id="receipt-store"
                value={store}
                onChange={(event) => setStore(event.target.value)}
                maxLength={80}
                placeholder="Indomaret"
              />
            </Field>
            <Field label="Tanggal" htmlFor="receipt-date">
              <Input
                id="receipt-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
          </div>

          <Field label="Total" htmlFor="receipt-total">
            <Input
              id="receipt-total"
              inputMode="numeric"
              value={total}
              onChange={(event) => setTotal(event.target.value)}
              placeholder="25500"
            />
          </Field>

          <Field label="Item (satu per baris)" htmlFor="receipt-items">
            <textarea
              id="receipt-items"
              value={itemsText}
              onChange={(event) => setItemsText(event.target.value)}
              rows={4}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              placeholder={"Susu 12000\nRoti 13500"}
            />
          </Field>

          <div className="flex gap-2">
            <button type="button" onClick={apply} className={buttonClasses({ size: "sm", className: "flex-1" })}>
              Isi ke form
            </button>
            <button
              type="button"
              onClick={reset}
              className={buttonClasses({ variant: "ghost", size: "sm" })}
            >
              Buang
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
