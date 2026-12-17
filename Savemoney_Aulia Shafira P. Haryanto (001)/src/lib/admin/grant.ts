import "server-only";

import type { PrismaClient, Subscription } from "@prisma/client";

import { claimAdminAction, releaseAdminActionClaim } from "./audit";
import { ADMIN_ACTION, type AdminActionType } from "./labels";
import {
  SUBSCRIPTION_STATUS,
  computeGrantPeriod,
  getActiveSubscription,
} from "@/lib/payments/payments";

/**
 * Aksi admin untuk langganan Pro. Memakai jalur perpanjangan yang sama dengan
 * `approvePayment` (`computeGrantPeriod` + Subscription baru, lalu baris lama
 * yang sudah lewat ditandai EXPIRED). Setiap aksi yang mengubah data mencatat
 * satu baris `AdminAction`; `requestKey` unik membuat kiriman ganda idempoten.
 */

export { ADMIN_ACTION };
export type { AdminActionType };

export const ADMIN_NOTE_MAX_LENGTH = 200;

export function normalizeAdminNote(raw: string | null | undefined): string {
  return (raw ?? "").trim().slice(0, ADMIN_NOTE_MAX_LENGTH);
}

const claimAction = claimAdminAction;
const releaseClaim = releaseAdminActionClaim;

export type GrantProParams = {
  targetUserId: string;
  planCode: string;
  adminEmail: string;
  adminUserId?: string | null;
  note: string;
  requestKey: string;
  now?: Date;
};

export type GrantProResult =
  | { status: "granted"; subscription: Subscription; extended: boolean }
  | { status: "already_processed" }
  | { status: "plan_not_found" }
  | { status: "user_not_found" };

export async function grantProByAdmin(
  prisma: PrismaClient,
  params: GrantProParams,
): Promise<GrantProResult> {
  const now = params.now ?? new Date();

  const plan = await prisma.plan.findUnique({ where: { code: params.planCode } });
  if (!plan || !plan.active) return { status: "plan_not_found" };

  const target = await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true },
  });
  if (!target) return { status: "user_not_found" };

  const claimed = await claimAction(prisma, {
    adminEmail: params.adminEmail,
    adminUserId: params.adminUserId ?? null,
    action: ADMIN_ACTION.grantPro,
    targetLabel: null,
    targetUserId: params.targetUserId,
    note: params.note,
    requestKey: params.requestKey,
  });
  if (!claimed) return { status: "already_processed" };

  try {
    const active = await getActiveSubscription(prisma, params.targetUserId, now);
    const period = computeGrantPeriod(plan.durationDays, active?.endsAt ?? null, now);
    const subscription = await prisma.subscription.create({
      data: {
        userId: params.targetUserId,
        planId: plan.id,
        status: SUBSCRIPTION_STATUS.active,
        startsAt: period.startsAt,
        endsAt: period.endsAt,
      },
    });

    await prisma.subscription.updateMany({
      where: {
        userId: params.targetUserId,
        status: SUBSCRIPTION_STATUS.active,
        endsAt: { lte: now },
        id: { not: subscription.id },
      },
      data: { status: SUBSCRIPTION_STATUS.expired },
    });

    return { status: "granted", subscription, extended: period.extended };
  } catch (error) {
    await releaseClaim(prisma, params.requestKey);
    throw error;
  }
}

export type RevokeProParams = {
  targetUserId: string;
  adminEmail: string;
  adminUserId?: string | null;
  note: string;
  requestKey: string;
  now?: Date;
};

export type RevokeProResult =
  | { status: "revoked"; count: number }
  | { status: "already_processed" }
  | { status: "not_pro" }
  | { status: "user_not_found" };

export async function revokeProByAdmin(
  prisma: PrismaClient,
  params: RevokeProParams,
): Promise<RevokeProResult> {
  const now = params.now ?? new Date();

  const target = await prisma.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true },
  });
  if (!target) return { status: "user_not_found" };

  const claimed = await claimAction(prisma, {
    adminEmail: params.adminEmail,
    adminUserId: params.adminUserId ?? null,
    action: ADMIN_ACTION.revokePro,
    targetLabel: null,
    targetUserId: params.targetUserId,
    note: params.note,
    requestKey: params.requestKey,
  });
  if (!claimed) return { status: "already_processed" };

  const result = await prisma.subscription.updateMany({
    where: { userId: params.targetUserId, endsAt: { gt: now } },
    data: { status: SUBSCRIPTION_STATUS.expired, endsAt: now },
  });

  if (result.count === 0) {
    // Tidak ada data yang berubah, jadi tidak ada baris log yang disimpan.
    await releaseClaim(prisma, params.requestKey);
    return { status: "not_pro" };
  }

  return { status: "revoked", count: result.count };
}
