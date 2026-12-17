"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { PLAN_LIMITS, deletePlanByAdmin, updatePlanByAdmin } from "@/lib/admin/plans";
import { requireAdminAction } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";

const baseSchema = z.object({
  planId: z.string().min(1).max(64),
  requestKey: z.string().min(8).max(64),
});

const updatePlanSchema = baseSchema.extend({
  priceRupiah: z.coerce
    .number()
    .int()
    .min(PLAN_LIMITS.priceMin)
    .max(PLAN_LIMITS.priceMax),
  durationDays: z.coerce
    .number()
    .int()
    .min(PLAN_LIMITS.durationMin)
    .max(PLAN_LIMITS.durationMax),
  sortOrder: z.coerce.number().int().min(PLAN_LIMITS.sortOrderMin).max(PLAN_LIMITS.sortOrderMax),
  active: z.enum(["1", "0"]).transform((value) => value === "1"),
});

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function backToPlans(hasil: string): never {
  redirect(`/admin/paket?hasil=${encodeURIComponent(hasil)}`);
}

export async function updatePlanAction(formData: FormData): Promise<void> {
  const admin = await requireAdminAction();

  const parsed = updatePlanSchema.safeParse({
    planId: field(formData, "planId"),
    requestKey: field(formData, "requestKey"),
    priceRupiah: field(formData, "priceRupiah"),
    durationDays: field(formData, "durationDays"),
    sortOrder: field(formData, "sortOrder"),
    active: field(formData, "active"),
  });
  if (!parsed.success) backToPlans("tidak_valid");

  const result = await updatePlanByAdmin(prisma, {
    planId: parsed.data.planId,
    input: {
      priceRupiah: parsed.data.priceRupiah,
      durationDays: parsed.data.durationDays,
      sortOrder: parsed.data.sortOrder,
      active: parsed.data.active,
    },
    adminEmail: admin.email,
    adminUserId: admin.id,
    requestKey: parsed.data.requestKey,
  });

  const hasil =
    result.status === "updated"
      ? "paket_diperbarui"
      : result.status === "unchanged"
        ? "tanpa_perubahan"
        : result.status === "already_processed"
          ? "sudah_diproses"
          : result.status === "invalid"
            ? "tidak_valid"
            : "paket_tidak_ada";

  backToPlans(hasil);
}

export async function deletePlanAction(formData: FormData): Promise<void> {
  const admin = await requireAdminAction();

  const parsed = baseSchema.safeParse({
    planId: field(formData, "planId"),
    requestKey: field(formData, "requestKey"),
  });
  if (!parsed.success) backToPlans("tidak_valid");

  const result = await deletePlanByAdmin(prisma, {
    planId: parsed.data.planId,
    adminEmail: admin.email,
    adminUserId: admin.id,
    requestKey: parsed.data.requestKey,
  });

  const hasil =
    result.status === "deleted"
      ? "paket_dihapus"
      : result.status === "already_processed"
        ? "sudah_diproses"
        : result.status === "in_use"
          ? "paket_dipakai"
          : "paket_tidak_ada";

  backToPlans(hasil);
}
