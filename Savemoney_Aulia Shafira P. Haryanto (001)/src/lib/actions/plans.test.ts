import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string; email: string; name: string } | null,
}));

vi.mock("@/lib/db", async () => {
  const { paymentPrisma } = await import("@/test/payment-db");
  return { prisma: paymentPrisma };
});
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const error = new Error(`NEXT_REDIRECT;replace;${url};307;`) as Error & { digest?: string };
    error.digest = error.message;
    throw error;
  },
  notFound: () => {
    const error = new Error("NEXT_HTTP_ERROR_FALLBACK;404") as Error & { digest?: string };
    error.digest = error.message;
    throw error;
  },
}));
vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: async () => state.user,
  requireUser: async () => state.user,
  requireOnboardedUser: async () => state.user,
}));

import { deletePlanAction, updatePlanAction } from "./plans";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

const ADMIN = { id: "admin-uji", email: "admin.uji@contoh.com", name: "Admin Uji" };
const NON_ADMIN = { id: "biasa-uji", email: "biasa.uji@contoh.com", name: "Biasa Uji" };
const originalAdminEmails = process.env.ADMIN_EMAILS;

let planId = "";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function updateForm(overrides: Record<string, string> = {}): FormData {
  return form({
    planId,
    requestKey: "kunci-aksi-paket-0001",
    priceRupiah: "20000",
    durationDays: "30",
    sortOrder: "1",
    active: "1",
    ...overrides,
  });
}

async function captureDigest(fn: () => Promise<unknown>): Promise<string> {
  let caught: unknown;
  try {
    await fn();
  } catch (error) {
    caught = error;
  }
  const digest = (caught as { digest?: string } | undefined)?.digest;
  if (!digest) throw caught ?? new Error("Aksi tidak melempar redirect/notFound.");
  return digest;
}

async function resetBulanan(): Promise<void> {
  await paymentPrisma.subscription.deleteMany();
  await paymentPrisma.payment.deleteMany();
  await paymentPrisma.adminAction.deleteMany();
  await paymentPrisma.plan.deleteMany({ where: { code: { startsWith: "uji-" } } });
  const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { code: "pro-bulanan" } });
  planId = plan.id;
  await paymentPrisma.plan.update({
    where: { id: planId },
    data: { priceRupiah: 15_000, durationDays: 30, sortOrder: 1, active: true },
  });
}

beforeAll(async () => {
  process.env.ADMIN_EMAILS = ADMIN.email;
});

beforeEach(async () => {
  process.env.ADMIN_EMAILS = ADMIN.email;
  state.user = ADMIN;
  await resetBulanan();
});

afterAll(async () => {
  await cleanupPaymentDb();
  if (originalAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = originalAdminEmails;
});

describe("otorisasi admin pada aksi paket", () => {
  it("non-admin mendapat 404 untuk ubah dan hapus paket", async () => {
    state.user = NON_ADMIN;
    expect(await captureDigest(() => updatePlanAction(updateForm()))).toBe(
      "NEXT_HTTP_ERROR_FALLBACK;404",
    );
    expect(
      await captureDigest(() =>
        deletePlanAction(form({ planId, requestKey: "kunci-aksi-hapus-0001" })),
      ),
    ).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
    const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: planId } });
    expect(plan.priceRupiah).toBe(15_000);
  });
});

describe("updatePlanAction", () => {
  it("menyimpan perubahan dan mengarahkan dengan hasil=paket_diperbarui", async () => {
    const digest = await captureDigest(() =>
      updatePlanAction(updateForm({ priceRupiah: "17500", durationDays: "45", sortOrder: "3" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=paket_diperbarui;307;");

    const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: planId } });
    expect(plan.priceRupiah).toBe(17_500);
    expect(plan.durationDays).toBe(45);
    expect(plan.sortOrder).toBe(3);
    expect(await paymentPrisma.adminAction.count()).toBe(1);
  });

  it("nilai sama → tanpa_perubahan", async () => {
    const digest = await captureDigest(() =>
      updatePlanAction(
        updateForm({ priceRupiah: "15000", durationDays: "30", sortOrder: "1", active: "1" }),
      ),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=tanpa_perubahan;307;");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("input tidak valid (harga 0 / durasi 0) ditolak", async () => {
    const harga = await captureDigest(() => updatePlanAction(updateForm({ priceRupiah: "0" })));
    expect(harga).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=tidak_valid;307;");
    const durasi = await captureDigest(() =>
      updatePlanAction(updateForm({ requestKey: "kunci-aksi-paket-0002", durationDays: "0" })),
    );
    expect(durasi).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=tidak_valid;307;");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
    const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: planId } });
    expect(plan.priceRupiah).toBe(15_000);
    expect(plan.durationDays).toBe(30);
  });

  it("menonaktifkan paket lewat aksi", async () => {
    const digest = await captureDigest(() =>
      updatePlanAction(updateForm({ active: "0", requestKey: "kunci-aksi-paket-0003" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=paket_diperbarui;307;");
    const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { id: planId } });
    expect(plan.active).toBe(false);
  });
});

describe("deletePlanAction", () => {
  it("paket terpakai ditolak dengan hasil=paket_dipakai", async () => {
    const user = await paymentPrisma.user.create({
      data: { email: "hapus.uji@contoh.com", name: "Hapus Uji", passwordHash: "x" },
    });
    await paymentPrisma.payment.create({
      data: {
        userId: user.id,
        planId,
        referenceCode: "SUB-UJI-HAPUS-1",
        uniqueCode: 101,
        amountRupiah: 15_101,
        planPriceRupiah: 15_000,
        planDurationDays: 30,
        status: "PAID",
        qrisPayload: "sintetis",
        expiresAt: new Date(),
      },
    });

    const digest = await captureDigest(() =>
      deletePlanAction(form({ planId, requestKey: "kunci-aksi-hapus-0002" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=paket_dipakai;307;");
    expect(await paymentPrisma.plan.findUnique({ where: { id: planId } })).not.toBeNull();
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("paket belum terpakai dihapus; kiriman ulang → sudah_diproses", async () => {
    const fresh = await paymentPrisma.plan.create({
      data: {
        code: "uji-buang-aksi",
        name: "Paket Buang",
        priceRupiah: 5_000,
        durationDays: 7,
        sortOrder: 9,
      },
    });
    const payload = form({ planId: fresh.id, requestKey: "kunci-aksi-hapus-0003" });

    const digest = await captureDigest(() => deletePlanAction(payload));
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=paket_dihapus;307;");
    expect(await paymentPrisma.plan.findUnique({ where: { id: fresh.id } })).toBeNull();

    const replay = await captureDigest(() => deletePlanAction(payload));
    expect(replay).toBe("NEXT_REDIRECT;replace;/admin/paket?hasil=sudah_diproses;307;");
    expect(await paymentPrisma.adminAction.count()).toBe(1);
  });
});
