import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { normalizeMerchantKey } from "@/lib/ai/draft";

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

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const error = new Error("NEXT_REDIRECT") as Error & { digest?: string };
    error.digest = `NEXT_REDIRECT;replace;${url};307;`;
    throw error;
  },
}));
vi.mock("@/lib/auth/current-user", () => ({
  requireOnboardedUser: async () => ({
    id: process.env.__TEST_USER_ID,
    name: "Test User",
    email: "test@savemoney.local",
    monthlyIncome: 1_500_000,
    incomeDay: 1,
    onboardedAt: new Date(),
  }),
}));

const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

type ActionModule = typeof import("@/lib/actions/transactions");

let actions: ActionModule;
let prisma: import("@prisma/client").PrismaClient;
let demoUserId: string;
let otherUserId: string;
let demoCategoryId: string;
let demoSecondCategoryId: string;
let otherCategoryId: string;

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function baseForm(overrides: Record<string, string> = {}) {
  return form({
    amount: "15000",
    categoryId: demoCategoryId ?? "",
    date: TODAY,
    merchant: "__test__ Bakso",
    note: "uji otomatis",
    type: "personal",
    source: "manual",
    rawInput: "bakso 15rb",
    ...overrides,
  });
}

beforeAll(async () => {
  const db = await import("@/lib/db");
  prisma = db.prisma;
  actions = await import("@/lib/actions/transactions");

  const demo = await prisma.user.findUniqueOrThrow({
    where: { email: "demo@savemoney.id" },
    select: { id: true },
  });
  demoUserId = demo.id;
  process.env.__TEST_USER_ID = demoUserId;

  const other = await prisma.user.create({
    data: {
      email: `uji-${Date.now()}@savemoney.local`,
      name: "Pengguna Lain",
      passwordHash: "x",
      onboardedAt: new Date(),
    },
    select: { id: true },
  });
  otherUserId = other.id;

  const demoCategory = await prisma.category.findFirstOrThrow({
    where: { userId: demoUserId, slug: "makan" },
    select: { id: true },
  });
  demoCategoryId = demoCategory.id;

  const secondCategory = await prisma.category.findFirstOrThrow({
    where: { userId: demoUserId, slug: "sosial" },
    select: { id: true },
  });
  demoSecondCategoryId = secondCategory.id;

  const otherCategory = await prisma.category.create({
    data: { userId: otherUserId, slug: "rahasia", name: "Rahasia", icon: "🔒", color: "#123456" },
    select: { id: true },
  });
  otherCategoryId = otherCategory.id;
});

afterAll(async () => {
  await prisma.transaction.deleteMany({
    where: { OR: [{ userId: otherUserId }, { merchant: { startsWith: "__test__" } }] },
  });
  await prisma.merchantRule.deleteMany({ where: { merchantLabel: { startsWith: "__test__" } } });
  await prisma.user.deleteMany({ where: { id: otherUserId } });
  await prisma.$disconnect();
});

describe("createTransactionAction", () => {
  it("menyimpan transaksi milik pengguna yang login lalu mengalihkan ke daftar", async () => {
    await expect(actions.createTransactionAction(null, baseForm())).rejects.toMatchObject({
      digest: expect.stringContaining("/transactions?status=created"),
    });

    const saved = await prisma.transaction.findFirst({
      where: { userId: demoUserId, merchant: "__test__ Bakso" },
      select: { amount: true, categoryId: true, type: true, rawInput: true },
    });

    expect(saved).toMatchObject({
      amount: 15_000,
      categoryId: demoCategoryId,
      type: "personal",
      rawInput: "bakso 15rb",
    });
  });

  it("menolak nominal tidak valid tanpa menyimpan apa pun", async () => {
    const state = await actions.createTransactionAction(null, baseForm({ amount: "0" }));
    expect(state?.fieldErrors?.amount).toBeTruthy();

    const count = await prisma.transaction.count({
      where: { userId: demoUserId, merchant: "__test__ Bakso", amount: 0 },
    });
    expect(count).toBe(0);
  });

  it("menolak kategori milik pengguna lain", async () => {
    const state = await actions.createTransactionAction(
      null,
      baseForm({ categoryId: otherCategoryId, merchant: "__test__ Curian" }),
    );
    expect(state?.fieldErrors?.categoryId).toBeTruthy();

    const count = await prisma.transaction.count({ where: { merchant: "__test__ Curian" } });
    expect(count).toBe(0);
  });
});

describe("updateTransactionAction", () => {
  it("mengubah transaksi sendiri", async () => {
    const created = await prisma.transaction.create({
      data: {
        userId: demoUserId,
        categoryId: demoCategoryId,
        amount: 10_000,
        date: new Date(),
        merchant: "__test__ Ubah",
      },
      select: { id: true },
    });

    await expect(
      actions.updateTransactionAction(
        null,
        baseForm({ id: created.id, amount: "12.500", merchant: "__test__ Ubah" }),
      ),
    ).rejects.toMatchObject({ digest: expect.stringContaining("/transactions?status=updated") });

    const updated = await prisma.transaction.findUniqueOrThrow({
      where: { id: created.id },
      select: { amount: true },
    });
    expect(updated.amount).toBe(12_500);
  });

  it("menolak transaksi milik pengguna lain", async () => {
    const foreign = await prisma.transaction.create({
      data: { userId: otherUserId, amount: 9_000, date: new Date(), merchant: "__test__ Asing" },
      select: { id: true },
    });

    const state = await actions.updateTransactionAction(
      null,
      baseForm({ id: foreign.id, merchant: "__test__ Dibajak" }),
    );
    expect(state?.error).toBeTruthy();

    const row = await prisma.transaction.findUniqueOrThrow({
      where: { id: foreign.id },
      select: { merchant: true, amount: true },
    });
    expect(row).toMatchObject({ merchant: "__test__ Asing", amount: 9_000 });
  });
});

describe("deleteTransactionAction", () => {
  it("menghapus transaksi sendiri", async () => {
    const created = await prisma.transaction.create({
      data: { userId: demoUserId, amount: 3_000, date: new Date(), merchant: "__test__ Hapus" },
      select: { id: true },
    });

    const result = await actions.deleteTransactionAction(created.id);
    expect(result.ok).toBe(true);

    const gone = await prisma.transaction.count({ where: { id: created.id } });
    expect(gone).toBe(0);
  });

  it("tidak bisa menghapus transaksi pengguna lain", async () => {
    const foreign = await prisma.transaction.create({
      data: { userId: otherUserId, amount: 4_000, date: new Date(), merchant: "__test__ Tetap" },
      select: { id: true },
    });

    const result = await actions.deleteTransactionAction(foreign.id);
    expect(result.ok).toBe(false);

    const stillThere = await prisma.transaction.count({ where: { id: foreign.id } });
    expect(stillThere).toBe(1);
  });
});

describe("aturan merchant dari koreksi kategori", () => {
  it("menyimpan aturan saat kategori yang dipilih beda dari saran AI", async () => {
    await expect(
      actions.createTransactionAction(
        null,
        baseForm({
          merchant: "__test__ Kopi Kenangan",
          categoryId: demoSecondCategoryId,
          aiSuggestedCategoryId: demoCategoryId,
        }),
      ),
    ).rejects.toMatchObject({ digest: expect.stringContaining("/transactions?status=created") });

    const rule = await prisma.merchantRule.findUnique({
      where: { userId_merchantKey: { userId: demoUserId, merchantKey: normalizeMerchantKey("__test__ Kopi Kenangan") ?? "" } },
      select: { categoryId: true, merchantLabel: true },
    });
    expect(rule).toMatchObject({ categoryId: demoSecondCategoryId, merchantLabel: "__test__ Kopi Kenangan" });
  });

  it("tidak menyimpan aturan bila kategori tidak dikoreksi", async () => {
    await expect(
      actions.createTransactionAction(
        null,
        baseForm({
          merchant: "__test__ Teh Manis",
          categoryId: demoCategoryId,
          aiSuggestedCategoryId: demoCategoryId,
        }),
      ),
    ).rejects.toMatchObject({ digest: expect.stringContaining("/transactions?status=created") });

    const rule = await prisma.merchantRule.findUnique({
      where: { userId_merchantKey: { userId: demoUserId, merchantKey: normalizeMerchantKey("__test__ Teh Manis") ?? "" } },
    });
    expect(rule).toBeNull();
  });

  it("tidak menyimpan aturan tanpa merchant", async () => {
    await expect(
      actions.createTransactionAction(
        null,
        baseForm({ merchant: "", categoryId: demoSecondCategoryId, aiSuggestedCategoryId: demoCategoryId }),
      ),
    ).rejects.toMatchObject({ digest: expect.stringContaining("/transactions?status=created") });

    const count = await prisma.merchantRule.count({ where: { userId: demoUserId, merchantKey: "" } });
    expect(count).toBe(0);
  });
});

describe("quickAddExpenseAction", () => {
  it("mencatat pengeluaran kecil sekali ketuk", async () => {
    const before = await prisma.transaction.count({
      where: { userId: demoUserId, source: "quick", note: "Catat cepat" },
    });

    const result = await actions.quickAddExpenseAction(2_000);
    expect(result.ok).toBe(true);

    const after = await prisma.transaction.count({
      where: { userId: demoUserId, source: "quick", note: "Catat cepat" },
    });
    expect(after).toBe(before + 1);
  });

  it("menolak nominal tidak masuk akal", async () => {
    expect((await actions.quickAddExpenseAction(0)).ok).toBe(false);
    expect((await actions.quickAddExpenseAction(-1)).ok).toBe(false);
    expect((await actions.quickAddExpenseAction(1.5)).ok).toBe(false);
  });
});
