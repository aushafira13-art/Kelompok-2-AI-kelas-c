import { remainingDue } from "./money";
import { isWithin } from "./range";
import type { ExpenseLike, SaleLike } from "./types";

export type ReportSummary = {
  omzet: number;
  hpp: number;
  labaKotor: number;
  biaya: number;
  labaBersih: number;
  transaksi: number;
  rataRata: number;
  piutang: number;
  tunaiMasuk: number;
};

export type ProductRank = { name: string; qty: number; omzet: number; laba: number };
export type CustomerRank = { name: string; total: number; transaksi: number; piutang: number };

export type ReportResult = {
  summary: ReportSummary;
  topProducts: ProductRank[];
  topCustomers: CustomerRank[];
};

/**
 * Ringkasan laporan dari data mentah. Penjualan berstatus `cancelled`
 * tidak dihitung sebagai omzet, tetapi piutangnya juga hilang.
 */
export function summarizeSales(
  sales: SaleLike[],
  expenses: ExpenseLike[],
  range?: { start: Date; end: Date },
): ReportResult {
  const active = sales.filter(
    (sale) => sale.status !== "cancelled" && (!range || isWithin(sale.date, range)),
  );
  const activeExpenses = expenses.filter((expense) => !range || isWithin(expense.date, range));

  const omzet = active.reduce((sum, sale) => sum + sale.total, 0);
  const hpp = active.reduce((sum, sale) => sum + sale.costTotal, 0);
  const biaya = activeExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const piutang = active.reduce((sum, sale) => sum + remainingDue(sale.total, sale.paidAmount), 0);
  const tunaiMasuk = active
    .filter((sale) => sale.paymentMethod === "cash")
    .reduce((sum, sale) => sum + Math.min(sale.paidAmount, sale.total), 0);

  const summary: ReportSummary = {
    omzet,
    hpp,
    labaKotor: omzet - hpp,
    biaya,
    labaBersih: omzet - hpp - biaya,
    transaksi: active.length,
    rataRata: active.length > 0 ? Math.round(omzet / active.length) : 0,
    piutang,
    tunaiMasuk,
  };

  return { summary, topProducts: rankProducts(active), topCustomers: rankCustomers(active) };
}

export function rankProducts(sales: SaleLike[], limit = 5): ProductRank[] {
  const map = new Map<string, ProductRank>();
  for (const sale of sales) {
    for (const item of sale.items) {
      const current = map.get(item.name) ?? { name: item.name, qty: 0, omzet: 0, laba: 0 };
      current.qty += item.qty;
      current.omzet += item.total;
      current.laba += item.total - item.qty * item.cost;
      map.set(item.name, current);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.omzet - a.omzet || b.qty - a.qty)
    .slice(0, limit);
}

export function rankCustomers(sales: SaleLike[], limit = 5): CustomerRank[] {
  const map = new Map<string, CustomerRank>();
  for (const sale of sales) {
    const name = sale.customerName?.trim();
    if (!name) continue;
    const current = map.get(name) ?? { name, total: 0, transaksi: 0, piutang: 0 };
    current.total += sale.total;
    current.transaksi += 1;
    current.piutang += remainingDue(sale.total, sale.paidAmount);
    map.set(name, current);
  }
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, limit);
}

/** Ringkasan tutup kasir: uang tunai yang seharusnya ada di laci. */
export function cashCloseSummary(params: {
  cashSales: number;
  cashExpenses: number;
  countedCash: number;
}) {
  const expectedCash = params.cashSales - params.cashExpenses;
  const difference = params.countedCash - expectedCash;
  return {
    expectedCash,
    difference,
    status: difference === 0 ? "pas" : difference > 0 ? "lebih" : "kurang",
  } as const;
}

/** Rata-rata omzet per hari aktif, untuk perbandingan cepat. */
export function averagePerActiveDay(sales: SaleLike[]): number {
  const days = new Set(
    sales.filter((sale) => sale.status !== "cancelled").map((sale) => sale.date.toDateString()),
  );
  if (days.size === 0) return 0;
  const total = sales
    .filter((sale) => sale.status !== "cancelled")
    .reduce((sum, sale) => sum + sale.total, 0);
  return Math.round(total / days.size);
}
