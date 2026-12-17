import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { PrismaClient, type Payment, type Plan } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { crc16Ccitt } from "./qris";
import {
  approvePayment,
  computeExpiresAt,
  computeGrantPeriod,
  computePaymentAmount,
  createPayment,
  expireStalePayments,
  generateReferenceCode,
  getActiveSubscription,
  isPaymentExpired,
  isSubscriptionActive,
  listActivePlans,
  PAYMENT_STATUS,
  PAYMENT_TTL_MINUTES,
  PENDING_PAYMENT_LIMIT,
  pickUniqueCode,
  referenceDateStamp,
  UNIQUE_CODE_MAX,
  UNIQUE_CODE_MIN,
} from "./payments";

/* -------------------------------------------------------------------------- */
/* QRIS statis sintetis untuk provider manual                                  */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/* Database uji: SQLite sementara dari migrasi 0001 + 0002                     */
/* -------------------------------------------------------------------------- */

let workDir: string;
let prisma: PrismaClient;
let userId: string;
const originalQris = process.env.QRIS_STATIC;

function toFileUrl(filePath: string): string {
  return `file:${filePath.replace(/\\/g, "/")}`;
}

function applyMigrations(dbPath: string): void {
  const db = new DatabaseSync(dbPath);
  try {
    for (const file of ["0001_init.sql", "0002_langganan.sql", "0003_admin.sql", "0004_paket.sql"]) {
      db.exec(readFileSync(resolve(process.cwd(), "migrations", file), "utf8"));
    }
  } finally {
    db.close();
  }
}

beforeAll(async () => {
  workDir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "savemoney-pay-"));
  const dbPath = join(workDir, "test.db");
  applyMigrations(dbPath);
  prisma = new PrismaClient({ datasourceUrl: toFileUrl(dbPath) });
  await prisma.$connect();

  const user = await prisma.user.create({
    data: {
      email: "uji.langganan@contoh.com",
      name: "Pengguna Uji",
      passwordHash: "bukan-hash-nyata-untuk-tes",
    },
  });
  userId = user.id;
});

afterAll(async () => {
  await prisma.$disconnect();
  rmSync(workDir, { recursive: true, force: true });
  if (originalQris === undefined) delete process.env.QRIS_STATIC;
  else process.env.QRIS_STATIC = originalQris;
});

beforeEach(async () => {
  process.env.QRIS_STATIC = syntheticStatic();
  await prisma.subscription.deleteMany();
  await prisma.payment.deleteMany();
});

async function planByCode(code: string): Promise<Plan> {
  return prisma.plan.findUniqueOrThrow({ where: { code } });
}

async function makePendingPayment(planCode: string, now: Date): Promise<Payment> {
  const outcome = await createPayment(prisma, { userId, planCode, now });
  if (!outcome.ok) throw new Error(`gagal membuat pembayaran uji: ${outcome.reason}`);
  return outcome.payment;
}

/* -------------------------------------------------------------------------- */
/* Fungsi murni                                                                */
/* -------------------------------------------------------------------------- */

describe("payments: fungsi murni", () => {
  it("computePaymentAmount = harga + kode unik, menolak kode di luar 101-999", () => {
    expect(computePaymentAmount(15_000, 101)).toBe(15_101);
    expect(computePaymentAmount(150_000, 999)).toBe(150_999);
    expect(() => computePaymentAmount(15_000, 100)).toThrow(/101/);
    expect(() => computePaymentAmount(15_000, 1000)).toThrow(/999/);
    expect(() => computePaymentAmount(15_000, 101.5)).toThrow();
    expect(() => computePaymentAmount(0, 101)).toThrow();
  });

  it("pickUniqueCode menghindari nominal yang sudah dipakai PENDING lain", () => {
    expect(pickUniqueCode(15_000, [15_101], () => 0)).toBe(102);
    expect(pickUniqueCode(15_000, [15_101, 15_102], () => 0)).toBe(103);
    expect(pickUniqueCode(15_000, [], () => 0)).toBe(UNIQUE_CODE_MIN);
    expect(pickUniqueCode(15_000, [], () => 0.999999)).toBe(UNIQUE_CODE_MAX);
    // Nominal paket lain tidak mengganggu pemilihan kode.
    expect(pickUniqueCode(15_000, [150_101], () => 0)).toBe(101);
  });

  it("pickUniqueCode mengembalikan null bila semua 899 kode terpakai", () => {
    const all = Array.from({ length: 899 }, (_, index) => 15_000 + UNIQUE_CODE_MIN + index);
    expect(pickUniqueCode(15_000, all, () => 0.5)).toBeNull();
  });

  it("kode referensi berformat SUB-YYYYMMDD-XXXX dengan tanggal WIB", () => {
    const now = new Date("2026-12-17T18:30:00.000Z"); // 18 Des 2026 01:30 WIB
    expect(referenceDateStamp(now)).toBe("20261218");
    expect(generateReferenceCode(now, () => 0)).toBe("SUB-20261218-AAAA");
    const code = generateReferenceCode(now, () => 0.5);
    expect(code).toMatch(/^SUB-20261218-[A-Z2-9]{4}$/);
  });

  it("kedaluwarsa 30 menit sejak dibuat", () => {
    const now = new Date("2026-12-17T03:00:00.000Z");
    expect(PAYMENT_TTL_MINUTES).toBe(30);
    expect(computeExpiresAt(now).toISOString()).toBe("2026-12-17T03:30:00.000Z");
  });

  it("perpanjangan menyambung dari endsAt bila masih aktif, atau mulai dari now", () => {
    const now = new Date("2026-12-17T03:00:00.000Z");
    const activeEnd = new Date("2026-12-25T03:00:00.000Z");

    const extended = computeGrantPeriod(30, activeEnd, now);
    expect(extended.extended).toBe(true);
    expect(extended.startsAt).toEqual(activeEnd);
    expect(extended.endsAt).toEqual(new Date("2027-01-24T03:00:00.000Z"));

    const fresh = computeGrantPeriod(365, null, now);
    expect(fresh.extended).toBe(false);
    expect(fresh.startsAt).toEqual(now);
    expect(fresh.endsAt).toEqual(new Date("2027-12-17T03:00:00.000Z"));

    const lapsed = computeGrantPeriod(30, new Date("2026-12-01T00:00:00.000Z"), now);
    expect(lapsed.extended).toBe(false);
    expect(lapsed.startsAt).toEqual(now);

    expect(() => computeGrantPeriod(0, null, now)).toThrow();
  });

  it("isPaymentExpired hanya untuk PENDING yang lewat expiresAt", () => {
    const now = new Date("2026-12-17T03:30:00.000Z");
    const expiresAt = new Date("2026-12-17T03:30:00.000Z");
    expect(isPaymentExpired({ status: PAYMENT_STATUS.pending, expiresAt }, now)).toBe(true);
    expect(isPaymentExpired({ status: PAYMENT_STATUS.pending, expiresAt: new Date("2026-12-17T03:31:00.000Z") }, now)).toBe(false);
    expect(isPaymentExpired({ status: PAYMENT_STATUS.paid, expiresAt }, now)).toBe(false);
    expect(isSubscriptionActive(new Date("2026-12-17T03:31:00.000Z"), now)).toBe(true);
    expect(isSubscriptionActive(expiresAt, now)).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* Migrasi & paket bawaan                                                     */
/* -------------------------------------------------------------------------- */

describe("payments: migrasi 0002_langganan.sql", () => {
  it("mengisi dua paket bawaan tanpa seed", async () => {
    const plans = await listActivePlans(prisma);
    expect(plans.map((plan) => [plan.code, plan.priceRupiah, plan.durationDays])).toEqual([
      ["pro-bulanan", 15_000, 30],
      ["pro-tahunan", 150_000, 365],
    ]);
  });
});

/* -------------------------------------------------------------------------- */
/* Pembuatan tagihan                                                           */
/* -------------------------------------------------------------------------- */

describe("payments: createPayment", () => {
  const now = new Date("2026-12-17T03:00:00.000Z");

  it("membuat tagihan PENDING: nominal = harga + kode unik, QRIS dinamis, kedaluwarsa 30 menit", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);
    const plan = await planByCode("pro-bulanan");

    expect(payment.status).toBe(PAYMENT_STATUS.pending);
    expect(payment.uniqueCode).toBeGreaterThanOrEqual(UNIQUE_CODE_MIN);
    expect(payment.uniqueCode).toBeLessThanOrEqual(UNIQUE_CODE_MAX);
    expect(payment.amountRupiah).toBe(plan.priceRupiah + payment.uniqueCode);
    expect(payment.expiresAt).toEqual(computeExpiresAt(now));
    expect(payment.paidAt).toBeNull();
    expect(payment.grantedAt).toBeNull();
    expect(payment.referenceCode).toMatch(/^SUB-20261217-[A-Z2-9]{4}$/);
    expect(payment.qrisPayload).toContain(`5405${payment.amountRupiah}`);
    expect(payment.qrisPayload).toContain("010212");
  });

  it("tagihan PENDING kedua tidak memakai nominal yang sama", async () => {
    const first = await makePendingPayment("pro-bulanan", now);
    const second = await makePendingPayment("pro-bulanan", now);
    expect(second.amountRupiah).not.toBe(first.amountRupiah);
    expect(second.referenceCode).not.toBe(first.referenceCode);
  });

  it("menghindari nominal yang sudah dipakai PENDING lain (kode unik dipaksa random 0)", async () => {
    const plan = await planByCode("pro-bulanan");
    await prisma.payment.create({
      data: {
        userId,
        planId: plan.id,
        referenceCode: "SUB-20261217-ZZZZ",
        uniqueCode: 101,
        amountRupiah: 15_101,
        status: PAYMENT_STATUS.pending,
        qrisPayload: syntheticStatic(),
        expiresAt: computeExpiresAt(now),
      },
    });
    const outcome = await createPayment(prisma, { userId, planCode: "pro-bulanan", now, random: () => 0 });
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.payment.uniqueCode).toBe(102);
  });

  it("membatasi 5 pembayaran PENDING per pengguna", async () => {
    for (let i = 0; i < PENDING_PAYMENT_LIMIT; i += 1) {
      await makePendingPayment("pro-bulanan", now);
    }
    const blocked = await createPayment(prisma, { userId, planCode: "pro-bulanan", now });
    expect(blocked).toEqual({ ok: false, reason: "PENDING_LIMIT" });
    expect(await prisma.payment.count({ where: { userId, status: PAYMENT_STATUS.pending } })).toBe(5);
  });

  it("tagihan kedaluwarsa ditandai EXPIRED dan tidak lagi memakan kuota PENDING", async () => {
    for (let i = 0; i < PENDING_PAYMENT_LIMIT; i += 1) {
      await makePendingPayment("pro-bulanan", now);
    }
    const later = new Date(now.getTime() + 31 * 60 * 1000);
    const outcome = await createPayment(prisma, { userId, planCode: "pro-bulanan", now: later });
    expect(outcome.ok).toBe(true);
    expect(await prisma.payment.count({ where: { userId, status: PAYMENT_STATUS.expired } })).toBe(5);
    expect(await prisma.payment.count({ where: { userId, status: PAYMENT_STATUS.pending } })).toBe(1);
  });

  it("menolak paket yang tidak ada", async () => {
    const outcome = await createPayment(prisma, { userId, planCode: "tidak-ada", now });
    expect(outcome).toEqual({ ok: false, reason: "PLAN_NOT_FOUND" });
  });

  it("expireStalePayments hanya menyentuh PENDING yang lewat waktu", async () => {
    const fresh = await makePendingPayment("pro-bulanan", now);
    const stale = await makePendingPayment("pro-bulanan", new Date(now.getTime() - 60 * 60 * 1000));
    const paidPlan = await planByCode("pro-bulanan");
    const paid = await prisma.payment.create({
      data: {
        userId,
        planId: paidPlan.id,
        referenceCode: "SUB-20261217-PAID",
        uniqueCode: 500,
        amountRupiah: 15_500,
        status: PAYMENT_STATUS.paid,
        qrisPayload: syntheticStatic(),
        expiresAt: new Date(now.getTime() - 60 * 60 * 1000),
      },
    });

    const count = await expireStalePayments(prisma, now, userId);
    expect(count).toBe(1);

    const statuses = await prisma.payment.findMany({
      where: { id: { in: [fresh.id, stale.id, paid.id] } },
      select: { id: true, status: true },
    });
    const byId = new Map(statuses.map((row) => [row.id, row.status]));
    expect(byId.get(fresh.id)).toBe(PAYMENT_STATUS.pending);
    expect(byId.get(stale.id)).toBe(PAYMENT_STATUS.expired);
    expect(byId.get(paid.id)).toBe(PAYMENT_STATUS.paid);
  });
});

/* -------------------------------------------------------------------------- */
/* Persetujuan idempoten                                                       */
/* -------------------------------------------------------------------------- */

describe("payments: approvePayment", () => {
  const now = new Date("2026-12-17T03:05:00.000Z");
  const admin = "admin@contoh.com";

  it("PENDING → PAID, memberi langganan, mengisi paidAt/approvedBy/grantedAt", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);
    const result = await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now });

    expect(result.status).toBe("approved");
    if (result.status !== "approved") return;

    expect(result.payment.status).toBe(PAYMENT_STATUS.paid);
    expect(result.payment.paidAt).toEqual(now);
    expect(result.payment.approvedBy).toBe(admin);
    expect(result.payment.grantedAt).toEqual(now);
    expect(result.subscription.paymentId).toBe(payment.id);
    expect(result.subscription.status).toBe("ACTIVE");
    expect(result.subscription.startsAt).toEqual(now);
    expect(result.subscription.endsAt).toEqual(new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000));
  });

  it("klik ganda bersamaan hanya memberi satu langganan", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);
    const results = await Promise.all([
      approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now }),
      approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now }),
    ]);
    const statuses = results.map((result) => result.status).sort();
    expect(statuses).toEqual(["already_granted", "approved"]);
    expect(await prisma.subscription.count({ where: { paymentId: payment.id } })).toBe(1);
  });

  it("pengulangan setelah selesai tidak memperpanjang dua kali", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);
    await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now });

    const later = new Date(now.getTime() + 60 * 60 * 1000);
    const again = await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now: later });
    expect(again.status).toBe("already_granted");
    expect(await prisma.subscription.count({ where: { userId } })).toBe(1);
    const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(stored.grantedAt).toEqual(now);
    expect(stored.paidAt).toEqual(now);
  });

  it("bila langkah perpanjangan gagal, ulangi approvePayment tanpa perpanjangan ganda", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);

    let failuresLeft = 1;
    const flaky = new Proxy(prisma, {
      get(target, property) {
        if (property === "subscription") {
          return new Proxy(target.subscription, {
            get(subTarget, subProperty) {
              if (subProperty === "create") {
                return async (...args: Parameters<typeof subTarget.create>) => {
                  if (failuresLeft > 0) {
                    failuresLeft -= 1;
                    throw new Error("simulasi kegagalan langkah 2");
                  }
                  return subTarget.create(...args);
                };
              }
              const value = (subTarget as unknown as Record<PropertyKey, unknown>)[subProperty];
              return typeof value === "function" ? value.bind(subTarget) : value;
            },
          });
        }
        const value = (target as unknown as Record<PropertyKey, unknown>)[property];
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as unknown as PrismaClient;

    await expect(approvePayment(flaky, { paymentId: payment.id, adminEmail: admin, now })).rejects.toThrow(
      /simulasi kegagalan/,
    );
    const midway = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(midway.status).toBe(PAYMENT_STATUS.paid);
    expect(midway.grantedAt).toBeNull();
    expect(await prisma.subscription.count({ where: { paymentId: payment.id } })).toBe(0);

    const retried = await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now });
    expect(retried.status).toBe("approved");
    expect(await prisma.subscription.count({ where: { paymentId: payment.id } })).toBe(1);

    const third = await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now });
    expect(third.status).toBe("already_granted");
    expect(await prisma.subscription.count({ where: { paymentId: payment.id } })).toBe(1);
  });

  it("perpanjangan menyambung dari endsAt langganan yang masih aktif", async () => {
    const monthly = await makePendingPayment("pro-bulanan", now);
    const first = await approvePayment(prisma, { paymentId: monthly.id, adminEmail: admin, now });
    expect(first.status).toBe("approved");
    if (first.status !== "approved") return;
    const firstEnd = first.subscription.endsAt;

    const yearly = await makePendingPayment("pro-tahunan", now);
    const second = await approvePayment(prisma, { paymentId: yearly.id, adminEmail: admin, now });
    expect(second.status).toBe("approved");
    if (second.status !== "approved") return;

    expect(second.subscription.startsAt).toEqual(firstEnd);
    expect(second.subscription.endsAt).toEqual(new Date(firstEnd.getTime() + 365 * 24 * 60 * 60 * 1000));

    const active = await getActiveSubscription(prisma, userId, now);
    expect(active?.id).toBe(second.subscription.id);
    expect(await prisma.subscription.count({ where: { userId } })).toBe(2);
  });

  it("menolak tagihan yang sudah kedaluwarsa dan menandainya EXPIRED", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);
    const afterExpiry = new Date(now.getTime() + 31 * 60 * 1000);
    const result = await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now: afterExpiry });

    expect(result.status).toBe("expired");
    if (result.status === "expired") expect(result.payment.status).toBe(PAYMENT_STATUS.expired);
    expect(await prisma.subscription.count({ where: { userId } })).toBe(0);
    const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(stored.paidAt).toBeNull();
    expect(stored.grantedAt).toBeNull();
  });

  it("menolak tagihan berstatus REJECTED/CANCELED tanpa memberi langganan", async () => {
    const payment = await makePendingPayment("pro-bulanan", now);
    await prisma.payment.update({ where: { id: payment.id }, data: { status: PAYMENT_STATUS.rejected } });

    const result = await approvePayment(prisma, { paymentId: payment.id, adminEmail: admin, now });
    expect(result.status).toBe("not_pending");
    expect(await prisma.subscription.count({ where: { userId } })).toBe(0);
    const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(stored.status).toBe(PAYMENT_STATUS.rejected);
  });

  it("pembayaran tidak dikenal mengembalikan not_found", async () => {
    const result = await approvePayment(prisma, { paymentId: "tidak-ada", adminEmail: admin, now });
    expect(result).toEqual({ status: "not_found" });
  });
});
