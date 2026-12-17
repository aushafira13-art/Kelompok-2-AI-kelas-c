"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import {
  ADMIN_NOTE_MAX_LENGTH,
  grantProByAdmin,
  normalizeAdminNote,
  revokeProByAdmin,
} from "@/lib/admin/grant";
import { requireAdminAction } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";

const baseSchema = z.object({
  targetUserId: z.string().min(1).max(64),
  requestKey: z.string().min(8).max(64),
  q: z.string().max(80).optional(),
  halaman: z.string().max(5).optional(),
});

const grantSchema = baseSchema.extend({
  planCode: z.string().min(1).max(40),
});

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function backToUsers(params: { hasil: string; q?: string; halaman?: string }): never {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.halaman && params.halaman !== "1") search.set("halaman", params.halaman);
  search.set("hasil", params.hasil);
  redirect(`/admin/pengguna?${search.toString()}`);
}

export async function grantProAction(formData: FormData): Promise<void> {
  const admin = await requireAdminAction();

  const parsed = grantSchema.safeParse({
    targetUserId: field(formData, "targetUserId"),
    planCode: field(formData, "planCode"),
    requestKey: field(formData, "requestKey"),
    q: field(formData, "q") || undefined,
    halaman: field(formData, "halaman") || undefined,
  });
  if (!parsed.success) backToUsers({ hasil: "tidak_valid" });

  const note = normalizeAdminNote(field(formData, "note"));
  if (!note) {
    backToUsers({ hasil: "catatan_kosong", q: parsed.data.q, halaman: parsed.data.halaman });
  }

  const result = await grantProByAdmin(prisma, {
    targetUserId: parsed.data.targetUserId,
    planCode: parsed.data.planCode,
    adminEmail: admin.email,
    adminUserId: admin.id,
    note: note.slice(0, ADMIN_NOTE_MAX_LENGTH),
    requestKey: parsed.data.requestKey,
  });

  const hasil =
    result.status === "granted"
      ? result.extended
        ? "pro_diperpanjang"
        : "pro_diberikan"
      : result.status === "already_processed"
        ? "sudah_diproses"
        : result.status === "plan_not_found"
          ? "paket_tidak_ada"
          : "pengguna_tidak_ada";

  backToUsers({ hasil, q: parsed.data.q, halaman: parsed.data.halaman });
}

export async function revokeProAction(formData: FormData): Promise<void> {
  const admin = await requireAdminAction();

  const parsed = baseSchema.safeParse({
    targetUserId: field(formData, "targetUserId"),
    requestKey: field(formData, "requestKey"),
    q: field(formData, "q") || undefined,
    halaman: field(formData, "halaman") || undefined,
  });
  if (!parsed.success) backToUsers({ hasil: "tidak_valid" });

  const note = normalizeAdminNote(field(formData, "note"));
  if (!note) {
    backToUsers({ hasil: "catatan_kosong", q: parsed.data.q, halaman: parsed.data.halaman });
  }

  const result = await revokeProByAdmin(prisma, {
    targetUserId: parsed.data.targetUserId,
    adminEmail: admin.email,
    adminUserId: admin.id,
    note,
    requestKey: parsed.data.requestKey,
  });

  const hasil =
    result.status === "revoked"
      ? "pro_dicabut"
      : result.status === "already_processed"
        ? "sudah_diproses"
        : result.status === "not_pro"
          ? "bukan_pro"
          : "pengguna_tidak_ada";

  backToUsers({ hasil, q: parsed.data.q, halaman: parsed.data.halaman });
}
