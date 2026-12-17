import "server-only";

import type { PrismaClient } from "@prisma/client";

export type AdminActionLogRow = {
  id: string;
  adminEmail: string;
  action: string;
  targetUserId: string;
  targetEmail: string | null;
  note: string;
  createdAt: Date;
};

/** Riwayat aksi admin terbaru; hanya email target, tanpa data keuangan. */
export async function listRecentAdminActions(
  prisma: PrismaClient,
  limit = 15,
): Promise<AdminActionLogRow[]> {
  const actions = await prisma.adminAction.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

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
    targetEmail: emailById.get(action.targetUserId) ?? null,
    note: action.note,
    createdAt: action.createdAt,
  }));
}
