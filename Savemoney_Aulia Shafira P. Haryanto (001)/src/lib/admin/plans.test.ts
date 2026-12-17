import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  deletePlanByAdmin,
  describePlanChanges,
  listPlansForAdmin,
  updatePlanByAdmin,
  validatePlanInput,
  type PlanInput,
} from "./plans";
import { approvePayment, listActivePlans } from "@/lib/payments/payments";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

afterAll(async () => {
  await cleanupPaymentDb();
});

const ADMIN = { email: "admin.uji@contoh.com", id: "admin-uji" };

beforeEach(async () => {
  await paymentPrisma.subscription.deleteMany();
  await paymentPrisma.payment.deleteMany();
  await paymentPrisma.adminAction.deleteMany();
  await paymentPrisma.plan.deleteMany({ where: { code: { startsWith: "uji-" } } });
});

async function makePlan(overrides: Partial<PlanInput> & { code: string; name?: string }) {
  return paymentPrisma.plan.create({
    data: {
      code: overrides.code,
      name: overrides.name ?? `Paket ${overrides.code}`,
      priceRupiah: overrides.priceRupiah ?? 20_000,
      durationDays: overrides.durationDays ?? 30,
      sortOrder: overrides.sortOrder ?? 10,
      active: overrides.active ?? true,
    },
  });
}

describe("validatePlanInput", () => {
  const valid: PlanInput = { priceRupiah: 15_000, durationDays: 30, sortOrder: 1, active: true };

  it("menerima nilai wajar", () => {
    expect(validatePlanInput(valid)).toEqual({ ok: true, value: valid });
    expect(validatePlanInput({ ...valid, durationDays: 1 }).ok).toBe(true);
    expect(validatePlanInput({ ...valid, sortOrder: 0 }).ok).toBe(true);
  });

  it("menolak harga nol/negatif/pecahan", () => {
    for (const price of [0, -1, 1.5, Number.NaN]) {
      const result = validatePlanInput({ ...valid, priceRupiah: price });
      expect(result.ok, `harga ${price}`).toBe(false);
    }
  });

  it("menolak durasi kurang dari 1 hari", () => {
    for (const duration of [0, -3, 1.2]) {
      expect(validatePlanInput({ ...valid, durationDays: duration }).ok).toBe(false);
    }
  });

  it("menolak urutan negatif", () => {
    expect(validatePlanInput({ ...valid, sortOrder: -1 }).ok).toBe(false);
  });
});

describe("describePlanChanges", () => {
  const base: PlanInput = { priceRupiah: 15_000, durationDays: 30, sortOrder: 1, active: true };

  it("string kosong bila tidak ada perubahan", () => {
    expect(describePlanChanges(base, { ...base })).toBe("");
  });

  it("merangkum harga, durasi, urutan, dan status", () => {
    const note = describePlanChanges(base, {
      priceRupiah: 20_000,
      durationDays: 45,
      sortOrder: 3,
      active: false,
    });
    expect(note).toContain("Harga Rp 15.000 → Rp 20.000");
    expect(note).toContain("Durasi 30 → 45 hari");
    expect(note).toContain("Urutan 1 → 3");
    expect(note).toContain("Status Aktif → Nonaktif");
  });
});

describe("updatePlanByAdmin", () => {
  it("memperbarui paket dan mencatat satu baris AdminAction", async () => {
    const plan = await makePlan({ code: "uji-ubah" });

    const result = await updatePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      input: { priceRupiah: 25_000, durationDays: 45, sortOrder: 2, active: false },
      adminEmail: ADMIN.email,
      adminUserId: ADMIN.id,
      requestKey: "kunci-paket-ubah-1",
    });
    expect(result.status).toBe("updated");

    const saved = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(saved.priceRupiah).toBe(25_000);
    expect(saved.durationDays).toBe(45);
    expect(saved.sortOrder).toBe(2);
    expect(saved.active).toBe(false);

    const logs = await paymentPrisma.adminAction.findMany({ where: { targetUserId: plan.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("update_plan");
    expect(logs[0].adminEmail).toBe(ADMIN.email);
    expect(logs[0].targetLabel).toBe("Paket uji-ubah");
    expect(logs[0].note).toContain("Harga Rp 20.000 → Rp 25.000");
    expect(logs[0].requestKey).toBe("kunci-paket-ubah-1");
  });

  it("idempoten: requestKey sama tidak mengubah dua kali", async () => {
    const plan = await makePlan({ code: "uji-ganda" });
    const params = {
      planId: plan.id,
      input: { priceRupiah: 30_000, durationDays: 30, sortOrder: 10, active: true },
      adminEmail: ADMIN.email,
      adminUserId: ADMIN.id,
      requestKey: "kunci-paket-ganda-1",
    };
    expect((await updatePlanByAdmin(paymentPrisma, params)).status).toBe("updated");

    const replay = await updatePlanByAdmin(paymentPrisma, {
      ...params,
      input: { priceRupiah: 99_000, durationDays: 90, sortOrder: 99, active: false },
    });
    expect(replay.status).toBe("already_processed");

    const saved = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(saved.priceRupiah).toBe(30_000);
    expect(await paymentPrisma.adminAction.count({ where: { targetUserId: plan.id } })).toBe(1);
  });

  it("nilai sama persis: tidak ada perubahan dan tidak ada log", async () => {
    const plan = await makePlan({ code: "uji-sama", priceRupiah: 20_000, durationDays: 30 });
    const result = await updatePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      input: { priceRupiah: 20_000, durationDays: 30, sortOrder: plan.sortOrder, active: true },
      adminEmail: ADMIN.email,
      requestKey: "kunci-paket-sama-1",
    });
    expect(result.status).toBe("unchanged");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("input tidak valid ditolak tanpa log", async () => {
    const plan = await makePlan({ code: "uji-invalid" });
    const result = await updatePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      input: { priceRupiah: 0, durationDays: 0, sortOrder: 0, active: true },
      adminEmail: ADMIN.email,
      requestKey: "kunci-paket-invalid-1",
    });
    expect(result.status).toBe("invalid");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
    const saved = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(saved.priceRupiah).toBe(20_000);
    expect(saved.durationDays).toBe(30);
  });

  it("paket tidak ditemukan", async () => {
    const result = await updatePlanByAdmin(paymentPrisma, {
      planId: "tidak-ada",
      input: { priceRupiah: 10_000, durationDays: 30, sortOrder: 0, active: true },
      adminEmail: ADMIN.email,
      requestKey: "kunci-paket-hilang-1",
    });
    expect(result.status).toBe("plan_not_found");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("tagihan lama (PENDING/PAID) tidak berubah dan pakai snapshot harga & durasi", async () => {
    const plan = await makePlan({ code: "uji-snap", priceRupiah: 20_000, durationDays: 30 });
    const user = await paymentPrisma.user.create({
      data: { email: "snap.uji@contoh.com", name: "Snap Uji", passwordHash: "x" },
    });
    const now = new Date();
    const payment = await paymentPrisma.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        referenceCode: "SUB-UJI-SNAP-1",
        uniqueCode: 101,
        amountRupiah: 20_101,
        planPriceRupiah: 20_000,
        planDurationDays: 30,
        status: "PENDING",
        qrisPayload: "sintetis",
        expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
      },
    });

    const updated = await updatePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      input: { priceRupiah: 55_000, durationDays: 60, sortOrder: 10, active: true },
      adminEmail: ADMIN.email,
      requestKey: "kunci-paket-snap-1",
    });
    expect(updated.status).toBe("updated");

    const after = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(after.amountRupiah).toBe(20_101);
    expect(after.planPriceRupiah).toBe(20_000);
    expect(after.planDurationDays).toBe(30);
    expect(after.status).toBe("PENDING");

    const approved = await approvePayment(paymentPrisma, {
      paymentId: payment.id,
      adminEmail: ADMIN.email,
      now,
    });
    expect(approved.status).toBe("approved");
    if (approved.status !== "approved") throw new Error("approve gagal");
    const days = (approved.subscription.endsAt.getTime() - approved.subscription.startsAt.getTime()) / (24 * 60 * 60 * 1000);
    expect(days).toBe(30);
  });
});

describe("deletePlanByAdmin", () => {
  it("menghapus paket yang belum pernah dipakai dan mencatat log", async () => {
    const plan = await makePlan({ code: "uji-buang" });
    const result = await deletePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      adminEmail: ADMIN.email,
      adminUserId: ADMIN.id,
      requestKey: "kunci-hapus-paket-1",
    });
    expect(result).toEqual({ status: "deleted", code: "uji-buang" });
    expect(await paymentPrisma.plan.findUnique({ where: { id: plan.id } })).toBeNull();

    const logs = await paymentPrisma.adminAction.findMany();
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("delete_plan");
    expect(logs[0].targetLabel).toBe("Paket uji-buang");
    expect(logs[0].note).toContain("uji-buang");

    const replay = await deletePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      adminEmail: ADMIN.email,
      requestKey: "kunci-hapus-paket-1",
    });
    expect(replay.status).toBe("already_processed");
    expect(await paymentPrisma.adminAction.count()).toBe(1);
  });

  it("menolak menghapus paket yang pernah dipakai (ada pembayaran)", async () => {
    const plan = await makePlan({ code: "uji-dipakai" });
    const user = await paymentPrisma.user.create({
      data: { email: "pakai.uji@contoh.com", name: "Pakai Uji", passwordHash: "x" },
    });
    await paymentPrisma.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        referenceCode: "SUB-UJI-PAKAI-1",
        uniqueCode: 101,
        amountRupiah: 20_101,
        planPriceRupiah: 20_000,
        planDurationDays: 30,
        status: "PAID",
        qrisPayload: "sintetis",
        expiresAt: new Date(),
      },
    });

    const result = await deletePlanByAdmin(paymentPrisma, {
      planId: plan.id,
      adminEmail: ADMIN.email,
      requestKey: "kunci-hapus-dipakai-1",
    });
    expect(result).toEqual({ status: "in_use", paymentCount: 1, subscriptionCount: 0 });
    expect(await paymentPrisma.plan.findUnique({ where: { id: plan.id } })).not.toBeNull();
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("paket tidak ditemukan", async () => {
    const result = await deletePlanByAdmin(paymentPrisma, {
      planId: "tidak-ada",
      adminEmail: ADMIN.email,
      requestKey: "kunci-hapus-hilang-1",
    });
    expect(result.status).toBe("plan_not_found");
  });
});

describe("listPlansForAdmin & listActivePlans", () => {
  it("admin melihat semua paket dengan jumlah pemakaian; /langganan hanya paket aktif", async () => {
    const active = await makePlan({ code: "uji-tampil", sortOrder: 0 });
    const hidden = await makePlan({ code: "uji-sembunyi", sortOrder: 1, active: false });

    const all = await listPlansForAdmin(paymentPrisma);
    const activeRow = all.find((plan) => plan.id === active.id);
    const hiddenRow = all.find((plan) => plan.id === hidden.id);
    expect(activeRow?.paymentCount).toBe(0);
    expect(activeRow?.subscriptionCount).toBe(0);
    expect(hiddenRow).not.toBeUndefined();

    const publicCodes = (await listActivePlans(paymentPrisma)).map((plan) => plan.code);
    expect(publicCodes).toContain("uji-tampil");
    expect(publicCodes).not.toContain("uji-sembunyi");

    await updatePlanByAdmin(paymentPrisma, {
      planId: active.id,
      input: { priceRupiah: 20_000, durationDays: 30, sortOrder: 0, active: false },
      adminEmail: ADMIN.email,
      requestKey: "kunci-nonaktifkan-1",
    });
    const after = (await listActivePlans(paymentPrisma)).map((plan) => plan.code);
    expect(after).not.toContain("uji-tampil");
  });
});
