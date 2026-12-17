import { requireUser } from "@/lib/auth/current-user";
import { isAdminUser } from "@/lib/auth/admin";
import { getMembership } from "@/lib/subscription/access";
import { AppShell } from "@/components/app/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const membership = await getMembership(user);
  const admin = isAdminUser(user);
  return (
    <AppShell user={user} pro={membership.pro} admin={admin}>
      {children}
    </AppShell>
  );
}
