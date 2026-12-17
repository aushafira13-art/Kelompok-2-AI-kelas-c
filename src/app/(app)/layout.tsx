import { requireUser } from "@/lib/auth/current-user";
import { getMembership } from "@/lib/subscription/access";
import { AppShell } from "@/components/app/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const membership = await getMembership(user);
  return (
    <AppShell user={user} pro={membership.pro}>
      {children}
    </AppShell>
  );
}
