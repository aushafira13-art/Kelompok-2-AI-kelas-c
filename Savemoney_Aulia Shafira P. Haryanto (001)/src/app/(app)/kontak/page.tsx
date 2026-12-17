import type { Metadata } from "next";
import { Users } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { listContacts } from "@/lib/queries/splitbill";
import { ContactManager } from "@/components/contacts/contact-manager";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Kontak" };

export default async function ContactsPage() {
  const user = await requireOnboardedUser();
  const contacts = await listContacts(user.id);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Kontak</h1>
        <p className="mt-0.5 text-sm text-muted">
          Teman yang sering ikut patungan. Nomor WhatsApp dipakai untuk mengirim tagihan dan pengingat.
        </p>
      </header>

      {contacts.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="Belum ada kontak"
          description="Tambahkan satu kontak di bawah. Setelah itu kamu bisa memilih peserta split bill dengan satu ketukan."
        />
      ) : null}

      <ContactManager contacts={contacts} />
    </div>
  );
}
