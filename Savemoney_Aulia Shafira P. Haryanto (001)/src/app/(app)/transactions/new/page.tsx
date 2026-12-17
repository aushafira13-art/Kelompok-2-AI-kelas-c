import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getCategories } from "@/lib/queries/transactions";
import { toDateInputValue } from "@/lib/date";
import { getAiConfig } from "@/lib/ai/client";
import { TransactionForm } from "@/components/transactions/transaction-form";

export const metadata: Metadata = { title: "Catat pengeluaran" };

export default async function NewTransactionPage() {
  const user = await requireOnboardedUser();
  const categories = await getCategories(user.id);
  const today = toDateInputValue(new Date());
  const ai = getAiConfig();

  return (
    <div className="space-y-4">
      <Link
        href="/transactions"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Kembali ke daftar
      </Link>

      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Catat pengeluaran</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Satu kalimat sudah cukup. Nominal, merchant, dan kategori terisi otomatis — periksa lalu
          simpan.
        </p>
      </header>

      <TransactionForm
        mode="create"
        categories={categories}
        defaults={{ date: today }}
        maxDate={today}
        aiConfigured={ai.configured}
        visionConfigured={ai.visionConfigured}
      />
    </div>
  );
}
