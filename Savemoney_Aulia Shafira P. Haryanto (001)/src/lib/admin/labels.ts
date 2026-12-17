/** Label aksi admin yang dipakai halaman admin dan log. Tanpa Prisma. */

export const ADMIN_ACTION = {
  grantPro: "grant_pro",
  revokePro: "revoke_pro",
  updatePlan: "update_plan",
  deletePlan: "delete_plan",
} as const;

export type AdminActionType = (typeof ADMIN_ACTION)[keyof typeof ADMIN_ACTION];

const LABELS: Record<string, string> = {
  [ADMIN_ACTION.grantPro]: "Beri Pro",
  [ADMIN_ACTION.revokePro]: "Cabut Pro",
  [ADMIN_ACTION.updatePlan]: "Ubah paket",
  [ADMIN_ACTION.deletePlan]: "Hapus paket",
};

export function adminActionLabel(action: string): string {
  return LABELS[action] ?? action;
}
