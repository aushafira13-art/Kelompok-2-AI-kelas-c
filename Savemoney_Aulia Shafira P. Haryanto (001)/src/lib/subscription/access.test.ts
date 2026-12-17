import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

import { getMembership, isPro, PRO_FEATURE_MESSAGES, PRO_FEATURES, proFeatureMessage } from "./access";

const NOW = new Date("2026-12-17T05:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

let freeUserId: string;
let proUserId: string;
let expiredUserId: string;
let planId: string;

beforeAll(async () => {
  const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { code: "pro-bulanan" } });
  planId = plan.id;

  const free = await paymentPrisma.user.create({
    data: { email: "gratis.uji@contoh.com", name: "Gratis Uji", passwordHash: "x" },
  });
  freeUserId = free.id;

  const pro = await paymentPrisma.user.create({
    data: { email: "pro.uji@contoh.com", name: "Pro Uji", passwordHash: "x" },
  });
  proUserId = pro.id;
  await paymentPrisma.subscription.create({
    data: {
      userId: proUserId,
      planId,
      startsAt: new Date(NOW.getTime() - 5 * DAY),
      endsAt: new Date(NOW.getTime() + 25 * DAY),
    },
  });

  const expired = await paymentPrisma.user.create({
    data: { email: "lewat.uji@contoh.com", name: "Lewat Uji", passwordHash: "x" },
  });
  expiredUserId = expired.id;
  await paymentPrisma.subscription.create({
    data: {
      userId: expiredUserId,
      planId,
      startsAt: new Date(NOW.getTime() - 40 * DAY),
      endsAt: new Date(NOW.getTime() - 1 * DAY),
      status: "EXPIRED",
    },
  });
});

afterAll(async () => {
  await cleanupPaymentDb();
});

describe("isPro(user)", () => {
  it("false untuk pengguna tanpa langganan", async () => {
    expect(await isPro({ id: freeUserId }, { db: paymentPrisma, now: NOW })).toBe(false);
  });

  it("true bila langganan masih aktif (endsAt > now)", async () => {
    expect(await isPro({ id: proUserId }, { db: paymentPrisma, now: NOW })).toBe(true);
  });

  it("false setelah endsAt lewat, data langganan tetap ada", async () => {
    expect(await isPro({ id: expiredUserId }, { db: paymentPrisma, now: NOW })).toBe(false);
    const rows = await paymentPrisma.subscription.count({ where: { userId: expiredUserId } });
    expect(rows).toBe(1);
  });

  it("true tepat sebelum endsAt, false tepat pada endsAt", async () => {
    const endsAt = new Date(NOW.getTime() + 1);
    const user = await paymentPrisma.user.create({
      data: { email: "batas.uji@contoh.com", name: "Batas Uji", passwordHash: "x" },
    });
    await paymentPrisma.subscription.create({
      data: { userId: user.id, planId, startsAt: new Date(NOW.getTime() - DAY), endsAt },
    });
    expect(await isPro({ id: user.id }, { db: paymentPrisma, now: NOW })).toBe(true);
    expect(await isPro({ id: user.id }, { db: paymentPrisma, now: endsAt })).toBe(false);
  });
});

describe("getMembership(user)", () => {
  it("Gratis: pro false dan endsAt null", async () => {
    expect(await getMembership({ id: freeUserId }, { db: paymentPrisma, now: NOW })).toEqual({
      pro: false,
      endsAt: null,
    });
  });

  it("Pro: pro true dan endsAt terisi", async () => {
    const membership = await getMembership({ id: proUserId }, { db: paymentPrisma, now: NOW });
    expect(membership.pro).toBe(true);
    expect(membership.endsAt).not.toBeNull();
    expect(membership.endsAt!.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it("langganan kedaluwarsa dilaporkan Gratis", async () => {
    expect(await getMembership({ id: expiredUserId }, { db: paymentPrisma, now: NOW })).toEqual({
      pro: false,
      endsAt: null,
    });
  });
});

describe("pesan fitur Pro", () => {
  it("setiap fitur punya pesan", () => {
    for (const key of Object.values(PRO_FEATURES)) {
      expect(PRO_FEATURE_MESSAGES[key].length).toBeGreaterThan(10);
      expect(proFeatureMessage(key)).toBe(PRO_FEATURE_MESSAGES[key]);
    }
  });

  it("kunci tak dikenal dan kosong menghasilkan null", () => {
    expect(proFeatureMessage("tidak-ada")).toBeNull();
    expect(proFeatureMessage(null)).toBeNull();
    expect(proFeatureMessage("")).toBeNull();
  });
});
