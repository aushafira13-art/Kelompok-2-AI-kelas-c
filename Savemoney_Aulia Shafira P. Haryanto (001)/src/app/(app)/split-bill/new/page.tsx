import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { listContacts } from "@/lib/queries/splitbill";
import { toDateInputValue } from "@/lib/date";
import { SplitBillForm } from "@/components/splitbill/split-form";

export const metadata: Metadata = { title: "Split bill baru" };

export default async function NewSplitBillPage() {
  const user = await requireOnboardedUser();
  const contacts = await listContacts(user.id);

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2">
        <Link
          href="/split-bill"
          aria-label="Kembali ke daftar split bill"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Tagihan baru</h1>
          <p className="text-xs text-muted">Pajak dan service dibagi proporsional, sisa pembulatan dirapikan otomatis.</p>
        </div>
      </header>

      <SplitBillForm
        contacts={contacts.map((contact) => ({ id: contact.id, name: contact.name, phone: contact.phone }))}
        hostName={user.name}
        defaultDate={toDateInputValue(new Date())}
      />
    </div>
  );
}
