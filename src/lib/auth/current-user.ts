import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/auth/session";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  monthlyIncome: number;
  incomeDay: number;
  mode: string;
  businessType: string;
  showPersonalTools: boolean;
  onboardedAt: Date | null;
};

/**
 * Data Access Layer: satu-satunya tempat membaca sesi + user.
 * Di-cache per request agar tidak query berulang di satu render.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      monthlyIncome: true,
      incomeDay: true,
      mode: true,
      businessType: true,
      showPersonalTools: true,
      onboardedAt: true,
    },
  });

  return user ?? null;
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Untuk halaman yang butuh profil lengkap (sudah onboarding). */
export async function requireOnboardedUser(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.onboardedAt) redirect("/onboarding");
  return user;
}
