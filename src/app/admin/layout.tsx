import type { Metadata } from "next";

import { requireAdminPage } from "@/lib/auth/admin";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "Panel Admin", template: "%s · Admin Savemoney" },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Pemeriksaan admin di server untuk seluruh area /admin; halaman dan aksi
  // tetap memeriksa ulang lewat requireAdminPage/requireAdminAction.
  const admin = await requireAdminPage();
  return <AdminShell adminEmail={admin.email}>{children}</AdminShell>;
}
