import "server-only";

import type { Plan, PrismaClient } from "@prisma/client";

import {
  claimAdminAction,
  isUniqueViolation,
  releaseAdminActionClaim,
} from "./audit";
import { ADMIN_ACTION } from "./labels";
import { ADMIN_NOTE_MAX_LENGTH } from "./grant";
import { formatRupiah } from "@/lib/utils";

/**
 * Pengelolaan paket oleh admin. Perubahan `Plan` hanya berlaku untuk tagihan
 * baru: `Payment` menyimpan snapshot harga & durasi saat dibuat, jadi tagihan
 * PENDING/PAID lama tidak berubah. Setiap perubahan tercatat di `AdminAction`
 * dengan `requestKey` unik (idempoten, aman diulang).
 */

export const PLAN_LIMITS = {
  priceMin: 1,
  priceMax: 100_000_000,
  durationMin: 1,
  durationMax: 3_650,
  sortOrderMin: 0,
  sortOrderMax: 9_999,
} as const;

export type PlanInput = {
  priceRupiah: number;
  durationDays: number;
  sortOrder: number;
  active: boolean;
};

export type PlanValidation =
  | { ok: true; value: PlanInput }
  | { ok: false; errors: string[] };

function isIntInRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

/** Validasi murni: harga positif, durasi minimal 1 hari, urutan >= 0. */
export function validatePlanInput(input: PlanInput): PlanValidation {
  const errors: string[] = [];
  if (!isIntInRange(input.priceRupiah, PLAN_LIMITS.priceMin, PLAN_LIMITS.priceMax)) {
    errors.push("Harga harus bilangan bulat positif.");
  }
  if (!isIntInRange(input.durationDays, PLAN_LIMITS.durationMin, PLAN_LIMITS.durationMax)) {
    errors.push("Durasi minimal 1 hari.");
  }
  if (!isIntInRange(input.sortOrder, PLAN_LIMITS.sortOrderMin, PLAN_LIMITS.sortOrderMax)) {
    errors.push("Urutan harus bilangan bulat 0 atau lebih.");
  }
  return errors.length === 0 ? { ok: true, value: input } : { ok: false, errors };
}

/** Ringkasan perubahan untuk catatan log; string kosong = tidak ada perubahan. */
export function describePlanChanges(before: PlanInput, after: PlanInput): string {
  const parts: string[] = [];
  if (before.priceRupiah !== after.priceRupiah) {
    parts.push(`Harga ${formatRupiah(before.priceRupiah)} → ${formatRupiah(after.priceRupiah)}`);
  }
  if (before.durationDays !== after.durationDays) {
    parts.push(`Durasi ${before.durationDays} → ${after.durationDays} hari`);
  }
  if (before.sortOrder !== after.sortOrder) {
    parts.push(`Urutan ${before.sortOrder} → ${after.sortOrder}`);
  }
  if (before.active !== after.active) {
    parts.push(`Status ${before.active ? "Aktif" : "Nonaktif"} → ${after.active ? "Aktif" : "Nonaktif"}`);
  }
  return parts.join("; ").slice(0, ADMIN_NOTE_MAX_LENGTH);
}

export type AdminPlanRow = Plan & { paymentCount: number; subscriptionCount: number };

/** Semua paket (aktif maupun nonaktif) beserta jumlah pemakaian. */
export async function listPlansForAdmin(prisma: PrismaClient): Promise<AdminPlanRow[]> {
  const plans = await prisma.plan.findMany({
    orderBy: [{ sortOrder: "asc" }, { priceRupiah: "asc" }],
    include: { _count: { select: { payments: true, subscriptions: true } } },
  });
  return plans.map(({ _count, ...plan }) => ({
    ...plan,
    paymentCount: _count.payments,
    subscriptionCount: _count.subscriptions,
  }));
}

export type UpdatePlanParams = {
  planId: string;
  input: PlanInput;
  adminEmail: string;
  adminUserId?: string | null;
  requestKey: string;
};

export type UpdatePlanResult =
  | { status: "updated"; plan: Plan; note: string }
  | { status: "unchanged"; plan: Plan }
  | { status: "already_processed" }
  | { status: "invalid"; errors: string[] }
  | { status: "plan_not_found" };

export async function updatePlanByAdmin(
  prisma: PrismaClient,
  params: UpdatePlanParams,
): Promise<UpdatePlanResult> {
  const validation = validatePlanInput(params.input);
  if (!validation.ok) return { status: "invalid", errors: validation.errors };
  const input = validation.value;

  const existingClaim = await prisma.adminAction.findUnique({
    where: { requestKey: params.requestKey },
    select: { id: true },
  });
  if (existingClaim) return { status: "already_processed" };

  const plan = await prisma.plan.findUnique({ where: { id: params.planId } });
  if (!plan) return { status: "plan_not_found" };

  const note = describePlanChanges(
    {
      priceRupiah: plan.priceRupiah,
      durationDays: plan.durationDays,
      sortOrder: plan.sortOrder,
      active: plan.active,
    },
    input,
  );
  if (!note) return { status: "unchanged", plan };

  const claimed = await claimAdminAction(prisma, {
    adminEmail: params.adminEmail,
    adminUserId: params.adminUserId ?? null,
    action: ADMIN_ACTION.updatePlan,
    targetUserId: plan.id,
    targetLabel: `Paket ${plan.code}`,
    note,
    requestKey: params.requestKey,
  });
  if (!claimed) return { status: "already_processed" };

  try {
    const updated = await prisma.plan.update({ where: { id: plan.id }, data: input });
    return { status: "updated", plan: updated, note };
  } catch (error) {
    await releaseAdminActionClaim(prisma, params.requestKey);
    throw error;
  }
}

export type DeletePlanParams = {
  planId: string;
  adminEmail: string;
  adminUserId?: string | null;
  requestKey: string;
};

export type DeletePlanResult =
  | { status: "deleted"; code: string }
  | { status: "already_processed" }
  | { status: "in_use"; paymentCount: number; subscriptionCount: number }
  | { status: "plan_not_found" };

/** Hapus paket hanya bila belum pernah dipakai; selain itu cukup dinonaktifkan. */
export async function deletePlanByAdmin(
  prisma: PrismaClient,
  params: DeletePlanParams,
): Promise<DeletePlanResult> {
  const existingClaim = await prisma.adminAction.findUnique({
    where: { requestKey: params.requestKey },
    select: { id: true },
  });
  if (existingClaim) return { status: "already_processed" };

  const plan = await prisma.plan.findUnique({ where: { id: params.planId } });
  if (!plan) return { status: "plan_not_found" };

  const [paymentCount, subscriptionCount] = await Promise.all([
    prisma.payment.count({ where: { planId: plan.id } }),
    prisma.subscription.count({ where: { planId: plan.id } }),
  ]);
  if (paymentCount > 0 || subscriptionCount > 0) {
    return { status: "in_use", paymentCount, subscriptionCount };
  }

  const claimed = await claimAdminAction(prisma, {
    adminEmail: params.adminEmail,
    adminUserId: params.adminUserId ?? null,
    action: ADMIN_ACTION.deletePlan,
    targetUserId: plan.id,
    targetLabel: `Paket ${plan.code}`,
    note: `Hapus paket ${plan.name} (${plan.code})`,
    requestKey: params.requestKey,
  });
  if (!claimed) return { status: "already_processed" };

  try {
    await prisma.plan.delete({ where: { id: plan.id } });
  } catch (error) {
    await releaseAdminActionClaim(prisma, params.requestKey);
    if (isUniqueViolation(error) || (error as { code?: string })?.code === "P2003") {
      return { status: "in_use", paymentCount: 1, subscriptionCount: 0 };
    }
    throw error;
  }

  return { status: "deleted", code: plan.code };
}
