import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessProfile, getBusinessSettings } from "@/lib/queries/business";
import { getTemplate } from "@/lib/business/templates";
import { BusinessProfileForm } from "@/components/business/profile-form";

export const metadata: Metadata = { title: "Profil usaha" };

export default async function ProfilUsahaPage() {
  const user = await requireOnboardedUser();
  const [profile, settings] = await Promise.all([getBusinessProfile(user.id), getBusinessSettings(user.id)]);
  const template = getTemplate(settings.businessType);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Profil usaha</h1>
        <p className="mt-0.5 text-xs text-muted">
          Tampil di bagian atas nota {template.itemNoun.toLowerCase()}. Kosongkan yang belum ada.
        </p>
      </header>

      <section className="card p-4">
        <BusinessProfileForm
          values={{
            name: profile?.name ?? "",
            contact: profile?.contact ?? "",
            address: profile?.address ?? "",
            bankName: profile?.bankName ?? "",
            accountNumber: profile?.accountNumber ?? "",
            accountHolder: profile?.accountHolder ?? "",
            qrisLabel: profile?.qrisLabel ?? "",
          }}
        />
      </section>
    </div>
  );
}
