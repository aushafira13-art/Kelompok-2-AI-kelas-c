import "server-only";
import { prisma } from "@/lib/db";
import { endOfWIBDay, startOfWIBDay } from "@/lib/date";
import { getTemplate } from "@/lib/business/templates";
import { lowStockProducts } from "@/lib/business/stock";
import { summarizeSales } from "@/lib/business/report";
import { periodRange, wibDayKey } from "@/lib/business/range";
import type { SaleLike } from "@/lib/business/types";

export type ProductWithStock = {
  id: string;
  name: string;
  kind: string;
  price: number;
  cost: number;
  unit: string;
  trackStock: boolean;
  minStock: number;
  isArchived: boolean;
  sortOrder: number;
  stock: number;
};

export async function getBusinessProfile(userId: string) {
  return prisma.businessProfile.findUnique({ where: { userId } });
}

export async function getBusinessSettings(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { mode: true, businessType: true, showPersonalTools: true, name: true },
  });
  return {
    mode: user?.mode ?? "mahasiswa",
    businessType: user?.businessType ?? "lainnya",
    showPersonalTools: user?.showPersonalTools ?? true,
    userName: user?.name ?? "",
  };
}

/** Stok dari buku mutasi, bukan kolom tersimpan. */
export async function getStockLevels(userId: string): Promise<Map<string, number>> {
  const grouped = await prisma.stockMovement.groupBy({
    by: ["productId"],
    where: { userId },
    _sum: { delta: true },
  });
  return new Map(grouped.map((row) => [row.productId, row._sum.delta ?? 0]));
}

export async function getProducts(
  userId: string,
  opts: { includeArchived?: boolean } = {},
): Promise<ProductWithStock[]> {
  const [products, levels] = await Promise.all([
    prisma.businessProduct.findMany({
      where: { userId, ...(opts.includeArchived ? {} : { isArchived: false }) },
      orderBy: [{ isArchived: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    }),
    getStockLevels(userId),
  ]);
  return products.map((product) => ({ ...product, stock: levels.get(product.id) ?? 0 }));
}

export async function getLowStock(userId: string) {
  const products = await getProducts(userId);
  const levels = new Map(products.map((product) => [product.id, product.stock]));
  return lowStockProducts(products, levels);
}

export async function listCustomers(userId: string) {
  const [customers, sales] = await Promise.all([
    prisma.businessCustomer.findMany({ where: { userId }, orderBy: { name: "asc" } }),
    prisma.businessSale.findMany({
      where: { userId, status: { not: "cancelled" } },
      select: { customerId: true, total: true, paidAmount: true, date: true },
    }),
  ]);

  return customers.map((customer) => {
    const own = sales.filter((sale) => sale.customerId === customer.id);
    const total = own.reduce((sum, sale) => sum + sale.total, 0);
    const unpaid = own.reduce((sum, sale) => sum + Math.max(0, sale.total - sale.paidAmount), 0);
    const last = own.reduce<Date | null>((latest, sale) => (!latest || sale.date > latest ? sale.date : latest), null);
    return { ...customer, total, unpaid, transactions: own.length, lastVisit: last };
  });
}

export type SaleListOptions = {
  from?: Date;
  to?: Date;
  limit?: number;
  orderStatus?: string;
  onlyUnpaid?: boolean;
};

export async function listSales(userId: string, opts: SaleListOptions = {}) {
  return prisma.businessSale.findMany({
    where: {
      userId,
      ...(opts.from || opts.to
        ? {
            date: {
              ...(opts.from ? { gte: opts.from } : {}),
              ...(opts.to ? { lte: opts.to } : {}),
            },
          }
        : {}),
      ...(opts.orderStatus ? { orderStatus: opts.orderStatus } : {}),
      ...(opts.onlyUnpaid ? { status: { in: ["partial", "unpaid"] } } : {}),
    },
    orderBy: { date: "desc" },
    take: opts.limit ?? 50,
    include: { items: true },
  });
}

export async function getSale(userId: string, id: string) {
  return prisma.businessSale.findFirst({
    where: { id, userId },
    include: {
      items: true,
      payments: { orderBy: { paidAt: "desc" } },
      customer: true,
    },
  });
}

/** Penjualan + pengeluaran dalam rentang, siap dihitung laporan. */
export async function getReportData(
  userId: string,
  period: "day" | "week" | "month" | "custom",
  custom?: { from?: Date; to?: Date },
) {
  const range = periodRange(period, new Date(), custom);
  const [sales, expenses] = await Promise.all([
    prisma.businessSale.findMany({
      where: { userId, date: { gte: range.start, lte: range.end } },
      include: { items: true },
      orderBy: { date: "asc" },
    }),
    prisma.businessExpense.findMany({
      where: { userId, date: { gte: range.start, lte: range.end } },
      orderBy: { date: "asc" },
    }),
  ]);
  const report = summarizeSales(sales as SaleLike[], expenses, range);
  return { range, sales, expenses, ...report };
}

export async function getBusinessOverview(userId: string) {
  const now = new Date();
  const dayStart = startOfWIBDay(now);
  const dayEnd = endOfWIBDay(now);
  const [todaySales, recent, unpaid, waiting, expensesToday, profile, settings] = await Promise.all([
    prisma.businessSale.findMany({
      where: { userId, date: { gte: dayStart, lte: dayEnd }, status: { not: "cancelled" } },
      include: { items: true },
    }),
    listSales(userId, { limit: 6 }),
    prisma.businessSale.findMany({
      where: { userId, status: { in: ["partial", "unpaid"] } },
      select: { total: true, paidAmount: true, customerName: true, customerId: true },
    }),
    prisma.businessSale.findMany({
      where: { userId, orderStatus: { in: ["received", "processing", "ready"] } },
      select: { id: true, code: true, customerName: true, orderStatus: true, dueAt: true, date: true, total: true },
      orderBy: { date: "asc" },
    }),
    prisma.businessExpense.findMany({
      where: { userId, date: { gte: dayStart, lte: dayEnd } },
      select: { amount: true },
    }),
    getBusinessProfile(userId),
    getBusinessSettings(userId),
  ]);

  const omzet = todaySales.reduce((sum, sale) => sum + sale.total, 0);
  const hpp = todaySales.reduce((sum, sale) => sum + sale.costTotal, 0);
  const piutang = unpaid.reduce((sum, sale) => sum + Math.max(0, sale.total - sale.paidAmount), 0);
  const biaya = expensesToday.reduce((sum, expense) => sum + expense.amount, 0);
  const lowStock = getTemplate(settings.businessType).features.stock === "off" ? [] : await getLowStock(userId);

  return {
    omzet,
    hpp,
    laba: omzet - hpp,
    biaya,
    transaksi: todaySales.length,
    piutang,
    debtorCount: new Set(unpaid.map((sale) => sale.customerId ?? sale.customerName ?? "tanpa-nama")).size,
    waitingOrders: waiting,
    recent,
    lowStock,
    profile,
    settings,
    template: getTemplate(settings.businessType),
  };
}

export async function getExpenses(userId: string, limit = 30) {
  return prisma.businessExpense.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: limit,
  });
}

/** Data tutup kasir hari ini: tunai masuk, tunai keluar, dan catatan sebelumnya. */
export async function getCashCloseData(userId: string, date: Date = new Date()) {
  const start = startOfWIBDay(date);
  const end = endOfWIBDay(date);
  const day = wibDayKey(date);
  const [payments, expenses, existing] = await Promise.all([
    prisma.businessSalePayment.findMany({
      where: { method: "cash", paidAt: { gte: start, lte: end }, sale: { userId } },
      select: { amount: true },
    }),
    prisma.businessExpense.findMany({
      where: { userId, date: { gte: start, lte: end } },
      select: { amount: true, category: true },
    }),
    prisma.businessCashClose.findUnique({ where: { userId_day: { userId, day } } }),
  ]);
  return {
    day,
    cashSales: payments.reduce((sum, payment) => sum + payment.amount, 0),
    cashExpenses: expenses.reduce((sum, expense) => sum + expense.amount, 0),
    expenses,
    existing,
  };
}

export async function getCustomerLedger(userId: string, customerId: string) {
  const customer = await prisma.businessCustomer.findFirst({ where: { id: customerId, userId } });
  if (!customer) return null;
  const sales = await prisma.businessSale.findMany({
    where: { userId, customerId },
    orderBy: { date: "desc" },
    include: { items: true, payments: { orderBy: { paidAt: "desc" } } },
  });
  const total = sales.filter((sale) => sale.status !== "cancelled").reduce((sum, sale) => sum + sale.total, 0);
  const unpaid = sales.reduce((sum, sale) => sum + Math.max(0, sale.total - sale.paidAmount), 0);
  return { customer, sales, total, unpaid };
}

export async function getRecentMovements(userId: string, limit = 40) {
  return prisma.stockMovement.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { product: { select: { name: true, unit: true } } },
  });
}

/** Daftar order laundry yang belum diambil, urut paling lama. */
export async function getWaitingOrders(userId: string) {
  return prisma.businessSale.findMany({
    where: { userId, orderStatus: { in: ["received", "processing", "ready"] }, status: { not: "cancelled" } },
    orderBy: { date: "asc" },
    include: { items: true },
  });
}

/** Riwayat tutup kasir, terbaru dulu. */
export async function getCashCloses(userId: string, limit = 14) {
  return prisma.businessCashClose.findMany({
    where: { userId },
    orderBy: { day: "desc" },
    take: limit,
  });
}
