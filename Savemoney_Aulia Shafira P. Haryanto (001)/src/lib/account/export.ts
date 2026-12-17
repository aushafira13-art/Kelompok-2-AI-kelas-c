import type { PrismaClient } from "@prisma/client";

/**
 * Ekspor seluruh data milik satu pengguna sebagai objek JSON siap unduh.
 * Hanya membaca (tanpa `$transaction`, aman di D1) dan tidak pernah menyertakan
 * `passwordHash`. Mengembalikan `null` bila pengguna sudah tidak ada.
 */
export async function buildAccountExport(prisma: PrismaClient, userId: string, now: Date = new Date()) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      monthlyIncome: true,
      incomeDay: true,
      mode: true,
      businessType: true,
      showPersonalTools: true,
      onboardedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!user) return null;

  const [
    settings,
    categories,
    transactions,
    incomes,
    budgets,
    merchantRules,
    usageCounters,
    contacts,
    splitBills,
    debts,
    businessProfile,
    products,
    hppRecipes,
    customers,
    sales,
    orders,
    stockMovements,
    businessExpenses,
    cashCloses,
    eventBudgets,
    subscriptions,
    payments,
  ] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId },
      select: {
        theme: true,
        aiConsent: true,
        smallExpenseReminder: true,
        reminderTime: true,
        paymentInfo: true,
        updatedAt: true,
      },
    }),
    prisma.category.findMany({ where: { userId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.transaction.findMany({ where: { userId }, orderBy: [{ date: "asc" }, { createdAt: "asc" }] }),
    prisma.income.findMany({ where: { userId }, orderBy: [{ date: "asc" }] }),
    prisma.budget.findMany({ where: { userId }, orderBy: [{ period: "asc" }] }),
    prisma.merchantRule.findMany({ where: { userId } }),
    prisma.usageCounter.findMany({ where: { userId }, orderBy: [{ day: "asc" }, { feature: "asc" }] }),
    prisma.contact.findMany({ where: { userId }, orderBy: [{ name: "asc" }] }),
    prisma.splitBill.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }],
      include: {
        participants: {
          select: {
            id: true,
            name: true,
            isHost: true,
            shareAmount: true,
            sortOrder: true,
            contactId: true,
          },
        },
        items: {
          select: {
            id: true,
            name: true,
            amount: true,
            sortOrder: true,
            shares: { select: { participantId: true } },
          },
        },
      },
    }),
    prisma.debt.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }],
      include: {
        payments: { select: { id: true, amount: true, paidAt: true, note: true } },
      },
    }),
    prisma.businessProfile.findUnique({ where: { userId } }),
    prisma.businessProduct.findMany({ where: { userId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.hppRecipe.findMany({
      where: { userId },
      include: {
        items: {
          select: {
            name: true,
            packPrice: true,
            packQty: true,
            packUnit: true,
            qtyUsed: true,
            useUnit: true,
            sortOrder: true,
          },
        },
      },
    }),
    prisma.businessCustomer.findMany({ where: { userId }, orderBy: [{ name: "asc" }] }),
    prisma.businessSale.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }],
      include: {
        items: { select: { name: true, unit: true, qty: true, price: true, cost: true, total: true } },
        payments: { select: { amount: true, method: true, paidAt: true, note: true } },
      },
    }),
    prisma.businessOrder.findMany({
      where: { userId },
      orderBy: [{ pickupAt: "asc" }],
      include: {
        items: { select: { name: true, unit: true, qty: true, price: true, cost: true, total: true } },
      },
    }),
    prisma.stockMovement.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }] }),
    prisma.businessExpense.findMany({ where: { userId }, orderBy: [{ date: "asc" }] }),
    prisma.businessCashClose.findMany({ where: { userId }, orderBy: [{ day: "asc" }] }),
    prisma.eventBudget.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }],
      include: {
        components: {
          select: { name: true, kind: true, amount: true, sortOrder: true },
        },
      },
    }),
    prisma.subscription.findMany({
      where: { userId },
      orderBy: [{ startsAt: "asc" }],
      include: { plan: { select: { code: true, name: true } } },
    }),
    prisma.payment.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }],
      include: { plan: { select: { code: true, name: true } } },
    }),
  ]);

  return {
    exportedAt: now.toISOString(),
    format: "savemoney-export-v1",
    account: user,
    settings,
    categories,
    transactions,
    incomes,
    budgets,
    merchantRules,
    usageCounters,
    contacts,
    splitBills,
    debts,
    business: {
      profile: businessProfile,
      products,
      hppRecipes,
      customers,
      sales,
      orders,
      stockMovements,
      expenses: businessExpenses,
      cashCloses,
    },
    eventBudgets,
    billing: {
      subscriptions,
      payments,
    },
  };
}
