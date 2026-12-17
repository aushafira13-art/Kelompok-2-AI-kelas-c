import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";

import { clampPage } from "./users";

export const ADMIN_LOG_PAGE_SIZE = 20;

export type AdminActionLogRow = {
  id: string;
  adminEmail: string;
  action: string;
  targetUserId: string;
  targetLabel: string | null;
  targetEmail: string | null;
  note: string;
  createdAt: Date;
};

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export type ClaimAdminActionInput = {
  adminEmail: string;
  adminUserId: string | null;
  action: string;
  targetUserId: string;
  targetLabel?: string | null;
  note: string;
  requestKey: string;
};

/**
 * Klaim satu baris log sekaligus kunci idempotensi (`requestKey` unik).
 * `false` berarti kunci itu sudah pernah diproses.
 */
export async function claimAdminAction(
  prisma: PrismaClient,
  data: ClaimAdminActionInput,
): Promise<boolean> {
  try {
    await prisma.adminAction.create({
      data: { ...data, targetLabel: data.targetLabel ?? null },
    });
    return true;
  } catch (error) {
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

/** Batalkan klaim bila tidak jadi ada data yang berubah. */
export async function releaseAdminActionClaim(
  prisma: PrismaClient,
  requestKey: string,
): Promise<void> {
  await prisma.adminAction.deleteMany({ where: { requestKey } }).catch(() => undefined);
}

type ActionRecord = {
  id: string;
  adminEmail: string;
  action: string;
  targetUserId: string;
  targetLabel: string | null;
  note: string;
  createdAt: Date;
};

async function withTargetEmails(
  prisma: PrismaClient,
  actions: ActionRecord[],
): Promise<AdminActionLogRow[]> {
  const ids = [...new Set(actions.map((action) => action.targetUserId))];
  const users =
    ids.length === 0
      ? []
      : await prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, email: true },
        });
  const emailById = new Map(users.map((user) => [user.id, user.email]));

  return actions.map((action) => ({
    id: action.id,
    adminEmail: action.adminEmail,
    action: action.action,
    targetUserId: action.targetUserId,
    targetLabel: action.targetLabel,
    targetEmail: emailById.get(action.targetUserId) ?? null,
    note: action.note,
    createdAt: action.createdAt,
  }));
}

/** Riwayat aksi admin terbaru; hanya email target, tanpa data keuangan. */
export async function listRecentAdminActions(
  prisma: PrismaClient,
  limit = 15,
): Promise<AdminActionLogRow[]> {
  const actions = await prisma.adminAction.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return withTargetEmails(prisma, actions);
}

export type AdminActionPage = {
  rows: AdminActionLogRow[];
  total: number;
  page: number;
  pageCount: number;
};

/** Riwayat aksi admin dengan paging untuk `/admin/log`. */
export async function listAdminActionsPage(
  prisma: PrismaClient,
  params: { page?: string | number | null; pageSize?: number } = {},
): Promise<AdminActionPage> {
  const pageSize = params.pageSize ?? ADMIN_LOG_PAGE_SIZE;
  const total = await prisma.adminAction.count();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = clampPage(params.page ?? null, pageCount);

  const actions = await prisma.adminAction.findMany({
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return { rows: await withTargetEmails(prisma, actions), total, page, pageCount };
}
