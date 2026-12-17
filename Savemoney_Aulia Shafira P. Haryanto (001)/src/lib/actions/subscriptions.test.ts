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

import { crc16Ccitt } from "@/lib/payments/qris";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";
import { saveProductAction, setProductArchivedAction } from "@/lib/actions/business";
import {
  approvePaymentAdminAction,
  recreatePaymentAction,
  rejectPaymentAdminAction,
  startSubscriptionAction,
  updatePaymentNoteAction,
} from "./subscriptions";

/* QRIS statis sintetis untuk tes (bukan data QRIS asli). */
function tlv(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, "0")}${value}`;
}
function syntheticStatic(): string {
  const body =
    tlv("00", "01") +
    tlv("01", "11") +
    tlv("26", tlv("00", "ID.CO.QRIS.WWW") + tlv("01", "936000000000000001") + tlv("03", "UMI")) +
    tlv("52", "5812") +
    tlv("53", "360") +
    tlv("58", "ID") +
    tlv("59", "WARUNG CONTOH") +
    tlv("60", "JAKARTA");
  const withCrc = `${body}6304`;
  return `${withCrc}${crc16Ccitt(withCrc)}`;
}

const ADMIN = { id: "admin-uji", email: "admin.uji@contoh.com", name: "Admin Uji" };
const originalEnv = {
  QRIS_STATIC: process.env.QRIS_STATIC,
  ADMIN_EMAILS: process.env.ADMIN_EMAILS,
};

let buyerId: string;
let otherId: string;
let planCode: string;
let planPrice: number;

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

async function createPending(userId: string): Promise<string> {
  state.user = { id: userId, email: "pembeli.uji@contoh.com", name: "Pembeli Uji" };
  const digest = await captureDigest(() => startSubscriptionAction(form({ planCode })));
  const match = digest.match(/\/langganan\/bayar\/([^;]+);/);
  if (!match) throw new Error(`Redirect tak terduga: ${digest}`);
  return match[1];
}

beforeAll(async () => {
  process.env.QRIS_STATIC = syntheticStatic();
  process.env.ADMIN_EMAILS = ADMIN.email;

  const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { code: "pro-bulanan" } });
  planCode = plan.code;
  planPrice = plan.priceRupiah;

  const buyer = await paymentPrisma.user.create({
    data: { email: "pembeli.uji@contoh.com", name: "Pembeli Uji", passwordHash: "x", onboardedAt: new Date() },
  });
  buyerId = buyer.id;
  const other = await paymentPrisma.user.create({
    data: { email: "lain.uji@contoh.com", name: "Lain Uji", passwordHash: "x", onboardedAt: new Date() },
  });
  otherId = other.id;
});

beforeEach(async () => {
  process.env.QRIS_STATIC = syntheticStatic();
  process.env.ADMIN_EMAILS = ADMIN.email;
  await paymentPrisma.payment.updateMany({
    where: { userId: buyerId, status: "PENDING" },
    data: { status: "CANCELED" },
  });
});

afterAll(async () => {
  await cleanupPaymentDb();
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("startSubscriptionAction", () => {
  it("membuat tagihan PENDING berisi kode unik lalu membuka halaman bayar", async () => {
    const paymentId = await createPending(buyerId);
    const payment = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(payment.status).toBe("PENDING");
    expect(payment.amountRupiah).toBe(planPrice + payment.uniqueCode);
    expect(payment.uniqueCode).toBeGreaterThanOrEqual(101);
    expect(payment.uniqueCode).toBeLessThanOrEqual(999);
  });

  it("tanpa QRIS_STATIC diarahkan ke /langganan?error=qris", async () => {
    delete process.env.QRIS_STATIC;
    state.user = { id: buyerId, email: "pembeli.uji@contoh.com", name: "Pembeli Uji" };
    const digest = await captureDigest(() => startSubscriptionAction(form({ planCode })));
    expect(digest).toContain("/langganan?error=qris");
  });
});

describe("updatePaymentNoteAction", () => {
  it("pemilik bisa menyimpan catatan; pengguna lain ditolak", async () => {
    const paymentId = await createPending(buyerId);

    state.user = { id: otherId, email: "lain.uji@contoh.com", name: "Lain Uji" };
    const denied = await updatePaymentNoteAction(null, form({ paymentId, note: "Budi, 19.10" }));
    expect(denied?.ok).toBe(false);

    state.user = { id: buyerId, email: "pembeli.uji@contoh.com", name: "Pembeli Uji" };
    const saved = await updatePaymentNoteAction(null, form({ paymentId, note: "Budi, 19.10" }));
    expect(saved?.ok).toBe(true);
    const row = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(row.note).toBe("Budi, 19.10");
  });

  it("catatan lebih dari 200 karakter ditolak validasi", async () => {
    const paymentId = await createPending(buyerId);
    state.user = { id: buyerId, email: "pembeli.uji@contoh.com", name: "Pembeli Uji" };
    const result = await updatePaymentNoteAction(null, form({ paymentId, note: "a".repeat(201) }));
    expect(result?.ok).toBe(false);
    const row = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(row.note).toBeNull();
  });
});

describe("approvePaymentAdminAction", () => {
  it("non-admin ditolak 404 di server dan tagihan tetap PENDING", async () => {
    const paymentId = await createPending(buyerId);
    state.user = { id: buyerId, email: "pembeli.uji@contoh.com", name: "Pembeli Uji" };
    const digest = await captureDigest(() => approvePaymentAdminAction(form({ paymentId })));
    expect(digest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
    const payment = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(payment.status).toBe("PENDING");
    expect(await paymentPrisma.subscription.count({ where: { paymentId } })).toBe(0);
  });

  it("admin menyetujui; klik kedua idempoten tanpa perpanjangan ganda", async () => {
    const paymentId = await createPending(buyerId);
    state.user = ADMIN;

    const first = await captureDigest(() => approvePaymentAdminAction(form({ paymentId })));
    expect(first).toContain("hasil=approved");

    const paid = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(paid.status).toBe("PAID");
    expect(paid.approvedBy).toBe(ADMIN.email);
    const subs = await paymentPrisma.subscription.findMany({ where: { paymentId } });
    expect(subs).toHaveLength(1);
    const endsAt = subs[0].endsAt.getTime();

    const second = await captureDigest(() => approvePaymentAdminAction(form({ paymentId })));
    expect(second).toContain("hasil=already_granted");

    const subsAfter = await paymentPrisma.subscription.findMany({ where: { paymentId } });
    expect(subsAfter).toHaveLength(1);
    expect(subsAfter[0].endsAt.getTime()).toBe(endsAt);
  });

  it("dua persetujuan bersamaan hanya menghasilkan satu langganan", async () => {
    const paymentId = await createPending(buyerId);
    state.user = ADMIN;
    const results = await Promise.allSettled([
      approvePaymentAdminAction(form({ paymentId })),
      approvePaymentAdminAction(form({ paymentId })),
    ]);
    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(await paymentPrisma.subscription.count({ where: { paymentId } })).toBe(1);
  });

  it("tagihan kedaluwarsa tidak bisa disetujui", async () => {
    const paymentId = await createPending(buyerId);
    await paymentPrisma.payment.update({
      where: { id: paymentId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    state.user = ADMIN;
    const digest = await captureDigest(() => approvePaymentAdminAction(form({ paymentId })));
    expect(digest).toContain("hasil=expired");
    const payment = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(payment.status).toBe("EXPIRED");
    expect(await paymentPrisma.subscription.count({ where: { paymentId } })).toBe(0);
  });
});

describe("rejectPaymentAdminAction", () => {
  it("non-admin ditolak 404", async () => {
    const paymentId = await createPending(buyerId);
    state.user = { id: otherId, email: "lain.uji@contoh.com", name: "Lain Uji" };
    const digest = await captureDigest(() => rejectPaymentAdminAction(form({ paymentId })));
    expect(digest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
    const payment = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(payment.status).toBe("PENDING");
  });

  it("admin menolak; penolakan ulang tidak berefek dan tidak membuat langganan", async () => {
    const paymentId = await createPending(buyerId);
    state.user = ADMIN;
    const first = await captureDigest(() => rejectPaymentAdminAction(form({ paymentId })));
    expect(first).toContain("hasil=rejected");
    const second = await captureDigest(() => rejectPaymentAdminAction(form({ paymentId })));
    expect(second).toContain("hasil=not_pending");
    const payment = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(payment.status).toBe("REJECTED");
    expect(await paymentPrisma.subscription.count({ where: { paymentId } })).toBe(0);
  });
});

describe("recreatePaymentAction", () => {
  it("tagihan kedaluwarsa bisa dibuat ulang; tagihan lama jadi EXPIRED", async () => {
    const paymentId = await createPending(buyerId);
    await paymentPrisma.payment.update({
      where: { id: paymentId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    state.user = { id: buyerId, email: "pembeli.uji@contoh.com", name: "Pembeli Uji" };
    const digest = await captureDigest(() => recreatePaymentAction(form({ paymentId })));
    const match = digest.match(/\/langganan\/bayar\/([^;]+);/);
    expect(match).not.toBeNull();
    expect(match![1]).not.toBe(paymentId);
    const old = await paymentPrisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(old.status).toBe("EXPIRED");
  });

  it("tagihan milik pengguna lain tidak bisa dibuat ulang", async () => {
    const paymentId = await createPending(buyerId);
    state.user = { id: otherId, email: "lain.uji@contoh.com", name: "Lain Uji" };
    const digest = await captureDigest(() => recreatePaymentAction(form({ paymentId })));
    expect(digest).toContain("/langganan;");
  });
});

describe("batas 20 produk aktif (paket Gratis)", () => {
  it("Gratis ditolak saat 20 produk aktif, Pro boleh menambah", async () => {
    const owner = await paymentPrisma.user.create({
      data: { email: "produk.uji@contoh.com", name: "Produk Uji", passwordHash: "x", onboardedAt: new Date() },
    });
    state.user = { id: owner.id, email: "produk.uji@contoh.com", name: "Produk Uji" };

    for (let i = 0; i < 20; i += 1) {
      await paymentPrisma.businessProduct.create({
        data: { userId: owner.id, name: `Produk ${i + 1}`, price: 10_000 },
      });
    }

    const productForm = form({
      name: "Produk 21",
      kind: "product",
      price: "12000",
      cost: "0",
      unit: "pcs",
      minStock: "0",
    });
    const blocked = await saveProductAction(null, productForm);
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain("20");
    expect(
      await paymentPrisma.businessProduct.count({ where: { userId: owner.id, isArchived: false } }),
    ).toBe(20);

    const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { code: planCode } });
    await paymentPrisma.subscription.create({
      data: {
        userId: owner.id,
        planId: plan.id,
        startsAt: new Date(Date.now() - 60_000),
        endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const allowed = await saveProductAction(null, productForm);
    expect(allowed.ok).toBe(true);
    expect(
      await paymentPrisma.businessProduct.count({ where: { userId: owner.id, isArchived: false } }),
    ).toBe(21);
  });

  it("Gratis tidak bisa mengaktifkan kembali produk arsip saat sudah 20 aktif", async () => {
    const owner = await paymentPrisma.user.create({
      data: { email: "arsip.uji@contoh.com", name: "Arsip Uji", passwordHash: "x", onboardedAt: new Date() },
    });
    state.user = { id: owner.id, email: "arsip.uji@contoh.com", name: "Arsip Uji" };
    for (let i = 0; i < 20; i += 1) {
      await paymentPrisma.businessProduct.create({
        data: { userId: owner.id, name: `Aktif ${i + 1}`, price: 5_000 },
      });
    }
    const archived = await paymentPrisma.businessProduct.create({
      data: { userId: owner.id, name: "Arsip", price: 5_000, isArchived: true },
    });
    const digest = await captureDigest(() =>
      setProductArchivedAction(form({ id: archived.id, archived: "0" })),
    );
    expect(digest).toContain("/langganan?fitur=produk");
    const row = await paymentPrisma.businessProduct.findUniqueOrThrow({ where: { id: archived.id } });
    expect(row.isArchived).toBe(true);
  });
});
