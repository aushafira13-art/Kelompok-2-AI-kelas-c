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

import { grantProAction, revokeProAction } from "./admin";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

const ADMIN = { id: "admin-uji", email: "admin.uji@contoh.com", name: "Admin Uji" };
const NON_ADMIN = { id: "biasa-uji", email: "biasa.uji@contoh.com", name: "Biasa Uji" };
const originalAdminEmails = process.env.ADMIN_EMAILS;

let planCode = "";
let planDays = 0;

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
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

let userCounter = 0;
async function createTarget(): Promise<string> {
  userCounter += 1;
  const user = await paymentPrisma.user.create({
    data: {
      email: `target.${userCounter}@contoh.com`,
      name: `Target ${userCounter}`,
      passwordHash: "x",
    },
  });
  return user.id;
}

function grantForm(targetUserId: string, requestKey: string, overrides: Record<string, string> = {}) {
  return form({
    targetUserId,
    planCode,
    note: "Hadiah lomba kampus",
    requestKey,
    ...overrides,
  });
}

beforeAll(async () => {
  process.env.ADMIN_EMAILS = ADMIN.email;
  const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { code: "pro-bulanan" } });
  planCode = plan.code;
  planDays = plan.durationDays;
});

beforeEach(async () => {
  process.env.ADMIN_EMAILS = ADMIN.email;
  await paymentPrisma.adminAction.deleteMany();
  await paymentPrisma.subscription.deleteMany();
  state.user = ADMIN;
});

afterAll(async () => {
  await cleanupPaymentDb();
  if (originalAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = originalAdminEmails;
});

describe("otorisasi admin pada aksi", () => {
  it("non-admin mendapat 404 dan tidak ada data berubah", async () => {
    const targetId = await createTarget();
    state.user = NON_ADMIN;

    const grantDigest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-nonadmin-1")),
    );
    expect(grantDigest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");

    const revokeDigest = await captureDigest(() =>
      revokeProAction(
        form({ targetUserId: targetId, note: "Cabut", requestKey: "kunci-nonadmin-2" }),
      ),
    );
    expect(revokeDigest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");

    expect(await paymentPrisma.subscription.count()).toBe(0);
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("belum login diarahkan ke /login", async () => {
    const targetId = await createTarget();
    state.user = null;
    const digest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-tamu-0001")),
    );
    expect(digest).toContain("/login");
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });
});

describe("grantProAction", () => {
  it("memberi Pro dan mencatat satu baris AdminAction", async () => {
    const targetId = await createTarget();
    const now = new Date();
    const digest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-grant-0001")),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=pro_diberikan;307;");

    const subs = await paymentPrisma.subscription.findMany({ where: { userId: targetId } });
    expect(subs).toHaveLength(1);
    expect(subs[0].status).toBe("ACTIVE");
    const diffDays = (subs[0].endsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    expect(diffDays).toBeGreaterThan(planDays - 0.01);
    expect(diffDays).toBeLessThan(planDays + 0.01);

    const logs = await paymentPrisma.adminAction.findMany({ where: { targetUserId: targetId } });
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("grant_pro");
    expect(logs[0].adminEmail).toBe(ADMIN.email);
    expect(logs[0].adminUserId).toBe(ADMIN.id);
    expect(logs[0].note).toBe("Hadiah lomba kampus");
    expect(logs[0].requestKey).toBe("kunci-grant-0001");
  });

  it("idempoten: requestKey sama tidak memperpanjang dua kali", async () => {
    const targetId = await createTarget();
    await captureDigest(() => grantProAction(grantForm(targetId, "kunci-ganda-0001")));
    const first = await paymentPrisma.subscription.findFirstOrThrow({
      where: { userId: targetId },
    });

    const digest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-ganda-0001")),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=sudah_diproses;307;");

    const subs = await paymentPrisma.subscription.findMany({ where: { userId: targetId } });
    expect(subs).toHaveLength(1);
    expect(subs[0].endsAt.getTime()).toBe(first.endsAt.getTime());
    expect(await paymentPrisma.adminAction.count({ where: { targetUserId: targetId } })).toBe(1);
  });

  it("perpanjangan memakai jalur yang sama: mulai dari endsAt aktif", async () => {
    const targetId = await createTarget();
    await captureDigest(() => grantProAction(grantForm(targetId, "kunci-perpanjang-1")));
    const first = await paymentPrisma.subscription.findFirstOrThrow({
      where: { userId: targetId },
    });

    const digest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-perpanjang-2", { note: "Bonus kedua" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=pro_diperpanjang;307;");

    const second = await paymentPrisma.subscription.findFirstOrThrow({
      where: { userId: targetId },
      orderBy: { endsAt: "desc" },
    });
    expect(second.startsAt.getTime()).toBe(first.endsAt.getTime());
    expect(second.endsAt.getTime() - first.endsAt.getTime()).toBe(planDays * 24 * 60 * 60 * 1000);
    expect(await paymentPrisma.adminAction.count({ where: { targetUserId: targetId } })).toBe(2);
  });

  it("catatan wajib: kosong ditolak tanpa mengubah data", async () => {
    const targetId = await createTarget();
    const digest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-note-0001", { note: "   " })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=catatan_kosong;307;");
    expect(await paymentPrisma.subscription.count()).toBe(0);
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });

  it("paket tidak dikenal ditolak", async () => {
    const targetId = await createTarget();
    const digest = await captureDigest(() =>
      grantProAction(grantForm(targetId, "kunci-plan-0001", { planCode: "tidak-ada" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=paket_tidak_ada;307;");
    expect(await paymentPrisma.subscription.count()).toBe(0);
    expect(await paymentPrisma.adminAction.count()).toBe(0);
  });
});

describe("revokeProAction", () => {
  it("mencabut Pro sekarang, mencatat log, dan aman diulang", async () => {
    const targetId = await createTarget();
    await captureDigest(() => grantProAction(grantForm(targetId, "kunci-beri-0001")));

    const digest = await captureDigest(() =>
      revokeProAction(
        form({
          targetUserId: targetId,
          note: "Penyalahgunaan",
          requestKey: "kunci-cabut-0001",
        }),
      ),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=pro_dicabut;307;");

    const active = await paymentPrisma.subscription.count({
      where: { userId: targetId, endsAt: { gt: new Date() } },
    });
    expect(active).toBe(0);

    const logs = await paymentPrisma.adminAction.findMany({
      where: { targetUserId: targetId, action: "revoke_pro" },
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].note).toBe("Penyalahgunaan");

    // Kirim ulang dengan kunci sama → sudah diproses, log tetap satu.
    const replay = await captureDigest(() =>
      revokeProAction(
        form({
          targetUserId: targetId,
          note: "Penyalahgunaan",
          requestKey: "kunci-cabut-0001",
        }),
      ),
    );
    expect(replay).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=sudah_diproses;307;");

    // Kunci baru untuk pengguna yang sudah Gratis → bukan_pro, tanpa log baru.
    const again = await captureDigest(() =>
      revokeProAction(
        form({
          targetUserId: targetId,
          note: "Ulangi cabut",
          requestKey: "kunci-cabut-0002",
        }),
      ),
    );
    expect(again).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=bukan_pro;307;");
    expect(
      await paymentPrisma.adminAction.count({
        where: { targetUserId: targetId, action: "revoke_pro" },
      }),
    ).toBe(1);
  });

  it("catatan kosong ditolak", async () => {
    const targetId = await createTarget();
    await captureDigest(() => grantProAction(grantForm(targetId, "kunci-beri-0002")));
    const digest = await captureDigest(() =>
      revokeProAction(
        form({ targetUserId: targetId, note: "", requestKey: "kunci-cabut-0003" }),
      ),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/admin/pengguna?hasil=catatan_kosong;307;");
    expect(
      await paymentPrisma.subscription.count({ where: { userId: targetId, endsAt: { gt: new Date() } } }),
    ).toBe(1);
  });
});
