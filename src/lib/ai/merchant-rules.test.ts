import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Muat .env sebelum PrismaClient dibuat (vitest tidak memuat .env otomatis).
for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!match) continue;
  const value = match[2].replace(/^["']|["']$/g, "");
  if (!process.env[match[1]]) process.env[match[1]] = value;
}

// Tes integrasi memakai SQLite lokal, bukan binding D1 (tidak ada di Node).
vi.mock("@/lib/db", async () => {
  const { sqlitePrisma } = await import("@/test/sqlite-db");
  return { prisma: sqlitePrisma };
});

type RulesModule = typeof import("@/lib/ai/merchant-rules");

let rules: RulesModule;
let prisma: import("@prisma/client").PrismaClient;
let userId: string;
let otherUserId: string;
let makanId: string;
let transportId: string;
let archivedId: string;

beforeAll(async () => {
  const db = await import("@/lib/db");
  prisma = db.prisma;
  rules = await import("@/lib/ai/merchant-rules");

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `aturan-${stamp}@savemoney.local`,
      name: "Uji Aturan",
      passwordHash: "x",
      onboardedAt: new Date(),
    },
    select: { id: true },
  });
  userId = user.id;

  const other = await prisma.user.create({
    data: {
      email: `aturan-lain-${stamp}@savemoney.local`,
      name: "Uji Lain",
      passwordHash: "x",
      onboardedAt: new Date(),
    },
    select: { id: true },
  });
  otherUserId = other.id;

  const categories = await prisma.category.createManyAndReturn({
    data: [
      { userId, slug: "makan", name: "Makan", icon: "🍜", color: "#f97316" },
      { userId, slug: "transport", name: "Transport", icon: "🛵", color: "#0ea5e9" },
      { userId, slug: "arsip", name: "Arsip", icon: "📦", color: "#64748b", isArchived: true },
    ],
    select: { id: true, slug: true },
  });
  makanId = categories.find((item) => item.slug === "makan")!.id;
  transportId = categories.find((item) => item.slug === "transport")!.id;
  archivedId = categories.find((item) => item.slug === "arsip")!.id;
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: [userId, otherUserId] } } });
  await prisma.$disconnect();
});

describe("learnMerchantRule + findMerchantRule", () => {
  it("menyimpan koreksi pengguna dan menerapkannya lewat kunci ternormalisasi", async () => {
    const learned = await rules.learnMerchantRule({
      userId,
      merchant: "Bakso Pak Kumis",
      categoryId: transportId,
    });
    expect(learned).toBe(true);

    const match = await rules.findMerchantRule(userId, "bakso pak kumis");
    expect(match).toMatchObject({ categoryId: transportId, merchantLabel: "Bakso Pak Kumis" });
  });

  it("mengganti kategori saat pengguna mengoreksi ulang merchant yang sama", async () => {
    await rules.learnMerchantRule({ userId, merchant: "Bakso Pak Kumis", categoryId: makanId });

    const match = await rules.findMerchantRule(userId, "bakso pak kumis");
    expect(match?.categoryId).toBe(makanId);

    const count = await prisma.merchantRule.count({ where: { userId, merchantKey: "bakso pak kumis" } });
    expect(count).toBe(1);
  });

  it("tidak membocorkan aturan ke pengguna lain", async () => {
    expect(await rules.findMerchantRule(otherUserId, "bakso pak kumis")).toBeNull();
  });

  it("mengabaikan kategori yang sudah disembunyikan", async () => {
    await rules.learnMerchantRule({ userId, merchant: "Toko Arsip", categoryId: archivedId });
    expect(await rules.findMerchantRule(userId, "toko arsip")).toBeNull();
  });

  it("menolak merchant kosong dan kategori milik pengguna lain", async () => {
    expect(await rules.learnMerchantRule({ userId, merchant: null, categoryId: makanId })).toBe(false);
    expect(await rules.learnMerchantRule({ userId, merchant: "12345", categoryId: makanId })).toBe(false);
    expect(await rules.learnMerchantRule({ userId, merchant: "Warung Lain", categoryId: archivedId + "x" })).toBe(
      false,
    );

    const otherCategory = await prisma.category.create({
      data: { userId: otherUserId, slug: "punya-lain", name: "Punya Lain", icon: "🔒", color: "#123456" },
      select: { id: true },
    });
    expect(
      await rules.learnMerchantRule({ userId, merchant: "Warung Lain", categoryId: otherCategory.id }),
    ).toBe(false);
  });

  it("mendaftar aturan milik pengguna saja", async () => {
    const list = await rules.listMerchantRules(userId);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((rule) => rule.category.name)).toBe(true);
  });
});
