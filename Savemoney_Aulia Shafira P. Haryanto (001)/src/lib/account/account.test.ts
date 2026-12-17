import { afterAll, describe, expect, it } from "vitest";

import { buildAccountExport } from "./export";
import { deleteAccountData } from "./delete";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

const FIXED_NOW = new Date("2026-12-17T03:00:00.000Z");

async function seedUser(email: string) {
  return paymentPrisma.user.create({
    data: {
      email,
      name: "Pengguna Uji",
      passwordHash: "pbkdf2$100000$c2FsdA==$aGFzaA==",
      monthlyIncome: 1_300_000,
      incomeDay: 5,
      settings: { create: { paymentInfo: JSON.stringify({ bank: "BCA", number: "123" }) } },
    },
  });
}

async function seedFullUser(email: string) {
  const user = await seedUser(email);
  const category = await paymentPrisma.category.create({
    data: { userId: user.id, slug: "makan", name: "Makan" },
  });
  await paymentPrisma.transaction.create({
    data: {
      userId: user.id,
      categoryId: category.id,
      amount: 15_000,
      date: new Date("2026-12-01T05:00:00.000Z"),
      merchant: "Bakso",
    },
  });
  await paymentPrisma.income.create({
    data: { userId: user.id, amount: 1_300_000, date: new Date("2026-12-01T00:00:00.000Z") },
  });
  const contact = await paymentPrisma.contact.create({
    data: { userId: user.id, name: "Budi" },
  });
  const bill = await paymentPrisma.splitBill.create({
    data: {
      userId: user.id,
      title: "Makan malam",
      date: new Date("2026-12-02T12:00:00.000Z"),
      splitMode: "items",
      subtotal: 60_000,
      totalAmount: 60_000,
    },
  });
  const host = await paymentPrisma.splitParticipant.create({
    data: { splitBillId: bill.id, name: "Saya", isHost: true, shareAmount: 30_000 },
  });
  const guest = await paymentPrisma.splitParticipant.create({
    data: { splitBillId: bill.id, contactId: contact.id, name: "Budi", shareAmount: 30_000 },
  });
  const item = await paymentPrisma.splitItem.create({
    data: { splitBillId: bill.id, name: "Ayam", amount: 60_000 },
  });
  await paymentPrisma.splitItemShare.create({
    data: { itemId: item.id, participantId: host.id },
  });
  await paymentPrisma.splitItemShare.create({
    data: { itemId: item.id, participantId: guest.id },
  });
  const debt = await paymentPrisma.debt.create({
    data: {
      userId: user.id,
      contactName: "Budi",
      direction: "owed_to_me",
      amount: 30_000,
      splitBillId: bill.id,
      splitParticipantId: guest.id,
    },
  });
  await paymentPrisma.debtPayment.create({
    data: { debtId: debt.id, amount: 10_000 },
  });
  await paymentPrisma.businessProfile.create({
    data: { userId: user.id, name: "Warung Uji" },
  });
  const event = await paymentPrisma.eventBudget.create({
    data: { userId: user.id, name: "Seminar", eventType: "seminar" },
  });
  await paymentPrisma.eventBudgetItem.create({
    data: { budgetId: event.id, name: "Konsumsi", amount: 20_000 },
  });
  const plan = await paymentPrisma.plan.findFirstOrThrow({ where: { active: true } });
  const payment = await paymentPrisma.payment.create({
    data: {
      userId: user.id,
      planId: plan.id,
      referenceCode: `SUB-UJI-${user.id.slice(-6)}`,
      uniqueCode: 123,
      amountRupiah: plan.priceRupiah + 123,
      planPriceRupiah: plan.priceRupiah,
      planDurationDays: plan.durationDays,
      qrisPayload: "000201",
      expiresAt: new Date("2026-12-20T00:00:00.000Z"),
    },
  });
  await paymentPrisma.subscription.create({
    data: {
      userId: user.id,
      planId: plan.id,
      paymentId: payment.id,
      startsAt: new Date("2026-12-17T00:00:00.000Z"),
      endsAt: new Date("2027-01-16T00:00:00.000Z"),
    },
  });
  return { user, contact, bill, debt, item, guest };
}

afterAll(async () => {
  await cleanupPaymentDb();
});

describe("buildAccountExport", () => {
  it("mengembalikan null untuk pengguna yang tidak ada", async () => {
    expect(await buildAccountExport(paymentPrisma, "tidak-ada")).toBeNull();
  });

  it("mengekspor seluruh data milik pengguna tanpa passwordHash", async () => {
    const { user, bill, debt, item, guest } = await seedFullUser("ekspor@contoh.com");
    const data = await buildAccountExport(paymentPrisma, user.id, FIXED_NOW);

    expect(data).not.toBeNull();
    expect(data!.format).toBe("savemoney-export-v1");
    expect(data!.exportedAt).toBe(FIXED_NOW.toISOString());
    expect(data!.account.email).toBe("ekspor@contoh.com");
    expect(data!.account.monthlyIncome).toBe(1_300_000);
    expect(JSON.stringify(data)).not.toContain("passwordHash");
    expect(JSON.stringify(data)).not.toContain("pbkdf2$100000");

    expect(data!.settings?.paymentInfo).toContain("BCA");
    expect(data!.categories).toHaveLength(1);
    expect(data!.transactions).toHaveLength(1);
    expect(data!.incomes).toHaveLength(1);
    expect(data!.contacts).toHaveLength(1);
    expect(data!.splitBills).toHaveLength(1);
    expect(data!.splitBills[0].participants).toHaveLength(2);
    expect(data!.splitBills[0].items[0].id).toBe(item.id);
    expect(data!.splitBills[0].items[0].shares).toHaveLength(2);
    expect(data!.debts[0].id).toBe(debt.id);
    expect(data!.debts[0].payments).toHaveLength(1);
    expect(data!.business.profile?.name).toBe("Warung Uji");
    expect(data!.eventBudgets[0].components).toHaveLength(1);
    expect(data!.billing.payments).toHaveLength(1);
    expect(data!.billing.subscriptions).toHaveLength(1);
    expect(data!.billing.subscriptions[0].plan.code).toBeTruthy();
    expect(bill.id).toBe(data!.splitBills[0].id);
    expect(guest.name).toBe("Budi");
  });

  it("tidak mencampur data pengguna lain", async () => {
    const a = await seedUser("ekspor-a@contoh.com");
    const b = await seedFullUser("ekspor-b@contoh.com");
    const data = await buildAccountExport(paymentPrisma, a.id);
    expect(data!.transactions).toHaveLength(0);
    expect(data!.billing.payments).toHaveLength(0);
    expect(data!.account.email).toBe("ekspor-a@contoh.com");
    expect(b.user.email).toBe("ekspor-b@contoh.com");
  });
});

describe("deleteAccountData", () => {
  it("menghapus akun dan semua turunannya, aman diulang, tanpa menyentuh pengguna lain", async () => {
    const target = await seedFullUser("hapus@contoh.com");
    const other = await seedFullUser("tetap@contoh.com");

    const first = await deleteAccountData(paymentPrisma, target.user.id);
    expect(first).toBe(true);

    const userId = target.user.id;
    expect(await paymentPrisma.user.findUnique({ where: { id: userId } })).toBeNull();
    expect(await paymentPrisma.userSettings.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.category.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.transaction.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.income.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.contact.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.splitBill.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.splitItem.count({ where: { splitBill: { userId } } })).toBe(0);
    expect(await paymentPrisma.splitItemShare.count({ where: { item: { splitBill: { userId } } } })).toBe(0);
    expect(await paymentPrisma.splitParticipant.count({ where: { splitBill: { userId } } })).toBe(0);
    expect(await paymentPrisma.debt.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.debtPayment.count({ where: { debt: { userId } } })).toBe(0);
    expect(await paymentPrisma.businessProfile.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.eventBudget.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.eventBudgetItem.count({ where: { budget: { userId } } })).toBe(0);
    expect(await paymentPrisma.payment.count({ where: { userId } })).toBe(0);
    expect(await paymentPrisma.subscription.count({ where: { userId } })).toBe(0);

    // Data pengguna lain tetap utuh.
    expect(await paymentPrisma.user.findUnique({ where: { id: other.user.id } })).not.toBeNull();
    expect(await paymentPrisma.transaction.count({ where: { userId: other.user.id } })).toBe(1);
    expect(await paymentPrisma.splitBill.count({ where: { userId: other.user.id } })).toBe(1);

    // Diulang: tidak error, tidak ada yang dihapus lagi.
    expect(await deleteAccountData(paymentPrisma, target.user.id)).toBe(false);
  });

  it("aman untuk pengguna yang tidak punya data turunan", async () => {
    const user = await seedUser("polos@contoh.com");
    expect(await deleteAccountData(paymentPrisma, user.id)).toBe(true);
    expect(await paymentPrisma.user.findUnique({ where: { id: user.id } })).toBeNull();
  });
});
