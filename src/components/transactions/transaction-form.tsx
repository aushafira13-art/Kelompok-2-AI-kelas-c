"use client";

import { useEffect, useMemo, useRef, useState, useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, Mic, Sparkles, TriangleAlert, Wand2 } from "lucide-react";
import { parseAmountFromText } from "@/lib/money";
import { suggestCategorySlug } from "@/lib/category-rules";
import { createTransactionAction, updateTransactionAction } from "@/lib/actions/transactions";
import type { CategoryOption } from "@/lib/queries/transactions";
import { formatRupiah } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ReceiptCapture } from "@/components/transactions/receipt-capture";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function getRecognition(): SpeechRecognitionLike | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

function capitalize(text: string) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClasses({ size: "lg", className: "w-full" })}>
      {pending ? "Menyimpan…" : label}
    </button>
  );
}

export type TransactionFormDefaults = {
  id?: string;
  amount?: number;
  categoryId?: string | null;
  date: string;
  merchant?: string | null;
  note?: string | null;
  type?: string;
  source?: string;
  rawInput?: string | null;
};

export function TransactionForm({
  mode,
  categories,
  defaults,
  maxDate,
  aiConfigured = false,
  visionConfigured = false,
}: {
  mode: "create" | "edit";
  categories: CategoryOption[];
  defaults: TransactionFormDefaults;
  maxDate?: string;
  aiConfigured?: boolean;
  visionConfigured?: boolean;
}) {
  const [state, formAction] = useActionState(
    mode === "create" ? createTransactionAction : updateTransactionAction,
    null,
  );

  const [quickText, setQuickText] = useState(defaults.rawInput ?? "");
  const [manualAmount, setManualAmount] = useState<string | null>(
    defaults.amount ? String(defaults.amount) : null,
  );
  const [manualCategoryId, setManualCategoryId] = useState<string | null>(defaults.categoryId ?? null);
  const [manualMerchant, setManualMerchant] = useState<string | null>(defaults.merchant ?? null);
  const [note, setNote] = useState(defaults.note ?? "");
  const [type, setType] = useState(defaults.type === "business" ? "business" : "personal");
  const [date, setDate] = useState(defaults.date);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [aiSuggestedCategoryId, setAiSuggestedCategoryId] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const parsed = useMemo(() => parseAmountFromText(quickText), [quickText]);
  const suggestion = useMemo(() => {
    const slug = suggestCategorySlug(quickText);
    return slug ? categories.find((category) => category.slug === slug) ?? null : null;
  }, [quickText, categories]);
  const leftoverText = useMemo(() => {
    if (!parsed) return "";
    return quickText
      .replace(parsed.raw, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "");
  }, [quickText, parsed]);

  // Nilai di bawah diturunkan dari kalimat cepat selama pengguna belum mengubah manual.
  const amount = manualAmount ?? (parsed ? String(parsed.amount) : "");
  const categoryId = manualCategoryId ?? suggestion?.id ?? "";
  const merchant = manualMerchant ?? (leftoverText ? capitalize(leftoverText) : "");

  function resetManualFields() {
    setManualAmount(null);
    setManualCategoryId(null);
    setManualMerchant(null);
  }

  useEffect(() => {
    // Deteksi dukungan Web Speech hanya bisa dilakukan di klien.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVoiceSupported(getRecognition() !== null);
  }, []);

  function startVoice() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const recognition = getRecognition();
    if (!recognition) return;

    recognition.lang = "id-ID";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuickText(transcript);
        resetManualFields();
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  /** Kirim kalimat/transkrip ke server: MerchantRule dulu, lalu AI, lalu aturan lokal. */
  async function interpretQuick() {
    const text = quickText.trim();
    if (text.length < 2) {
      setAiError("Tulis dulu pengeluarannya, misalnya “kopi 8rb”.");
      return;
    }

    setAiBusy(true);
    setAiError(null);
    setAiNotice(null);
    try {
      const response = await fetch("/api/ai/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await response.json()) as
        | {
            ok: true;
            draft: {
              amount: number | null;
              categoryId: string | null;
              merchant: string | null;
              note: string | null;
              date: string;
              confidence: number;
              needsConfirmation: boolean;
            };
            notice: string | null;
          }
        | { ok: false; message?: string };

      if (!response.ok || !("ok" in data) || data.ok !== true) {
        setAiError(("message" in data && data.message) || "Belum bisa mengenali kalimat ini. Isi manual saja.");
        return;
      }

      const draft = data.draft;
      if (draft.amount != null) setManualAmount(String(draft.amount));
      setManualCategoryId(draft.categoryId ?? "");
      if (draft.merchant) setManualMerchant(draft.merchant);
      if (draft.note) setNote(draft.note);
      if (draft.date) setDate(draft.date);
      setAiSuggestedCategoryId(draft.categoryId ?? "");
      setAiConfidence(draft.confidence);
      setAiNotice(
        data.notice ??
          (draft.needsConfirmation
            ? "Hasil masih ragu. Cek kategori sebelum simpan."
            : "Sudah terisi otomatis. Cek sebentar lalu simpan."),
      );
    } catch {
      setAiError("Koneksi ke server gagal. Isi manual dulu, ya.");
    } finally {
      setAiBusy(false);
    }
  }

  function applyReceipt(payload: {
    store: string | null;
    date: string;
    total: number | null;
    note: string;
  }) {
    if (payload.total != null) setManualAmount(String(payload.total));
    if (payload.store) setManualMerchant(payload.store);
    if (payload.date) setDate(payload.date);
    if (payload.note) setNote(payload.note);
    setAiConfidence(null);
    setAiError(null);
    setAiNotice("Isi dari struk. Pilih kategori yang pas lalu simpan.");
  }

  const errorFor = (field: string) => state?.fieldErrors?.[field];

  return (
    <form action={formAction} className="space-y-4">
      {defaults.id ? <input type="hidden" name="id" value={defaults.id} /> : null}
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="source" value={defaults.source ?? (quickText.trim() ? "quick" : "manual")} />
      <input type="hidden" name="rawInput" value={quickText} />
      <input type="hidden" name="aiSuggestedCategoryId" value={aiSuggestedCategoryId} />

      {state?.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
          {state.error}
        </p>
      ) : null}

      {mode === "create" ? (
        <section className="card p-4">
          <label htmlFor="quick" className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Wand2 className="h-4 w-4 text-brand-strong dark:text-brand" aria-hidden="true" />
            Tulis satu kalimat
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="quick"
              value={quickText}
              onChange={(event) => {
                setQuickText(event.target.value);
                resetManualFields();
              }}
              autoComplete="off"
              autoFocus
              placeholder="bakso 15rb"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
            />
            {voiceSupported ? (
              <button
                type="button"
                onClick={startVoice}
                aria-pressed={listening}
                aria-label="Input suara bahasa Indonesia"
                className={cn(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-colors",
                  listening
                    ? "border-danger bg-danger-soft text-danger"
                    : "border-line bg-surface text-muted hover:text-ink",
                )}
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : (
              <span
                title="Browser ini tidak mendukung input suara. Ketik seperti biasa."
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-muted/50"
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-muted">
            {voiceSupported
              ? "Ketik atau tekan ikon mikrofon. Nominal dan kategori terisi sendiri."
              : "Browser ini belum mendukung input suara — ketik seperti biasa."}
          </p>

          {parsed ? (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="money text-base font-bold text-ink">{formatRupiah(parsed.amount)}</p>
                <p className="truncate text-[11px] text-muted">
                  dari “{parsed.raw}”
                  {suggestion ? ` · saran kategori ${suggestion.icon} ${suggestion.name}` : ""}
                </p>
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-brand-strong dark:text-brand" aria-hidden="true" />
            </div>
          ) : quickText.trim() ? (
            <p className="mt-3 rounded-xl bg-surface-2 px-3.5 py-2.5 text-xs text-muted">
              Nominal belum terbaca. Tulis seperti “15rb”, “20.000”, atau “dua puluh ribu”.
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void interpretQuick()}
              disabled={aiBusy || !quickText.trim()}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              {aiBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {aiBusy ? "Mengenali…" : "Kenali otomatis"}
            </button>
            <span className="text-[11px] leading-snug text-muted">
              {aiConfigured
                ? "AI aktif: kategori dan merchant dibaca dari kalimatmu."
                : "AI belum aktif — kategori ditebak dari kata kunci, tetap bisa dipakai."}
            </span>
          </div>

          {aiConfidence != null ? (
            <p
              className={cn(
                "mt-2 text-[11px] font-medium",
                aiConfidence < 0.6 ? "text-amber-700 dark:text-amber-300" : "text-muted",
              )}
            >
              Keyakinan {Math.round(aiConfidence * 100)}%
              {aiConfidence < 0.6 ? " — cek kategori sebelum simpan." : ""}
            </p>
          ) : null}

          {aiError ? (
            <p role="alert" className="mt-2 flex items-start gap-2 text-[11px] leading-relaxed text-danger">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {aiError}
            </p>
          ) : null}

          {aiNotice ? (
            <p
              className={cn(
                "mt-2 rounded-lg px-2.5 py-2 text-[11px] leading-relaxed",
                aiConfidence != null && aiConfidence < 0.6
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
                  : "bg-surface-2 text-muted",
              )}
            >
              {aiNotice}
            </p>
          ) : null}
        </section>
      ) : null}

      {mode === "create" ? (
        <ReceiptCapture onApply={applyReceipt} visionConfigured={visionConfigured} />
      ) : null}

      <section className="card space-y-4 p-4">
        <Field label="Nominal" htmlFor="amount" error={errorFor("amount")}>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
              Rp
            </span>
            <Input
              id="amount"
              name="amount"
              inputMode="numeric"
              value={amount}
              onChange={(event) => setManualAmount(event.target.value)}
              placeholder="15000"
              className="pl-10 text-lg font-bold"
              required
            />
          </div>
        </Field>

        <div>
          <p className="mb-1.5 block text-sm font-medium text-ink">Kategori</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setManualCategoryId("")}
              className={cn(
                "h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                categoryId === ""
                  ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
            >
              Tanpa kategori
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setManualCategoryId(category.id)}
                className={cn(
                  "h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                  categoryId === category.id
                    ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                    : "border-line bg-surface text-muted hover:text-ink",
                )}
              >
                <span aria-hidden="true">{category.icon}</span> {category.name}
              </button>
            ))}
          </div>
          {errorFor("categoryId") ? (
            <p role="alert" className="mt-1 text-xs font-medium text-danger">
              {errorFor("categoryId")}
            </p>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 block text-sm font-medium text-ink">Tipe</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: "personal", label: "Pribadi" },
              { value: "business", label: "Usaha" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setType(option.value)}
                className={cn(
                  "h-11 rounded-xl border text-sm font-semibold transition-colors",
                  type === option.value
                    ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                    : "border-line bg-surface text-muted hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Tanggal" htmlFor="date" error={errorFor("date")}>
          <Input
            id="date"
            name="date"
            type="date"
            value={date}
            max={maxDate}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </Field>

        <Field label="Merchant" htmlFor="merchant" hint="Opsional — nama warung, toko, atau aplikasi." error={errorFor("merchant")}>
          <Input
            id="merchant"
            name="merchant"
            value={merchant}
            onChange={(event) => setManualMerchant(event.target.value)}
            placeholder="Bakso Pak Kumis"
            maxLength={80}
          />
        </Field>

        <Field label="Catatan" htmlFor="note" error={errorFor("note")}>
          <Input
            id="note"
            name="note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Makan siang bareng teman"
            maxLength={200}
          />
        </Field>
      </section>

      <SubmitButton label={mode === "create" ? "Simpan pengeluaran" : "Simpan perubahan"} />

      <p className="flex items-center justify-center gap-1 text-center text-[11px] text-muted">
        <Check className="h-3 w-3" aria-hidden="true" />
        Tersimpan ke database dan langsung memperbarui beranda.
      </p>
    </form>
  );
}
