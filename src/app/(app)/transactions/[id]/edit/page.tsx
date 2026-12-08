import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getCategories, getTransactionById } from "@/lib/queries/transactions";
import { toDateInputValue } from "@/lib/date";
import { TransactionForm } from "@/components/transactions/transaction-form";

export const metadata: Metadata = { title: "Ubah transaksi" };

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireOnboardedUser();
  const { id } = await params;

  const [transaction, categories] = await Promise.all([
    getTransactionById(user.id, id),
    getCategories(user.id),
  ]);

  if (!transaction) notFound();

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
        <h1 className="text-2xl font-bold tracking-tight text-ink">Ubah transaksi</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Perubahan langsung memengaruhi ringkasan di beranda.
        </p>
      </header>

      <TransactionForm
        mode="edit"
        categories={categories}
        defaults={{
          id: transaction.id,
          amount: transaction.amount,
          categoryId: transaction.categoryId,
          date: toDateInputValue(transaction.date),
          merchant: transaction.merchant,
          note: transaction.note,
          type: transaction.type,
          source: transaction.source,
          rawInput: transaction.rawInput,
        }}
        maxDate={toDateInputValue(new Date())}
      />
    </div>
  );
}
