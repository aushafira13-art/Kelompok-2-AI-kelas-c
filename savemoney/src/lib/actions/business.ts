"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { endOfWIBDay, fromDateInputValue, isValidDateInput, startOfWIBDay } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { fieldErrorsFrom } from "@/lib/validation";
import {
  businessProfileSchema,
  cancelSaleSchema,
  cashCloseSchema,
  customerSchema,
  expenseSchema,
  modeSchema,
  productSchema,
  restockSchema,
  salePaymentSchema,
  saleSchema,
  stockAdjustSchema,
} from "@/lib/business/validation";
import { computeSaleTotals, paymentStatus, remainingDue } from "@/lib/business/money";
import { pendingMovements, restockDraft } from "@/lib/business/stock";
import { writeSale } from "@/lib/business/sale-writer";
import { canTransitionOrder, isOrderStatus } from "@/lib/business/status";
import { getTemplate } from "@/lib/business/templates";
import { wibDayKey } from "@/lib/business/range";
import { cashCloseSummary } from "@/lib/business/report";
import { isPro, PRO_FEATURES, proFeatureMessage } from "@/lib/subscription/access";
import { activeProductLimit, canActivateProduct } from "@/lib/subscription/limits";

export type BusinessActionResult = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  saleId?: string;
  orderId?: string;
  message?: string;
};

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function numberField(formData: FormData, key: string): number {
  const raw = text(formData, key).replace(/[^\d-]/g, "");
  return raw ? Number(raw) : Number.NaN;
}

function flag(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

function revalidateBusiness(paths: string[] = []) {
  revalidatePath("/usaha");
  revalidatePath("/usaha/kasir");
  revalidatePath("/usaha/produk");
  revalidatePath("/usaha/pelanggan");
  revalidatePath("/usaha/laporan");
  revalidatePath("/usaha/lainnya");
  revalidatePath("/dashboard");
  revalidatePath("/pengaturan");
  for (const path of paths) revalidatePath(path);
}

export async function updateModeAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = modeSchema.safeParse({
    mode: text(formData, "mode"),
    businessType: text(formData, "businessType"),
    showPersonalTools: flag(formData, "showPersonalTools"),
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      mode: parsed.data.mode,
      businessType: parsed.data.businessType,
      showPersonalTools: parsed.data.showPersonalTools,
    },
  });

  if (parsed.data.mode === "pedagang") {
    const profile = await prisma.businessProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!profile) {
      await prisma.businessProfile.create({
        data: { userId: user.id, name: user.name ? `Usaha ${user.name.split(" ")[0]}` : "Usaha saya" },
      });
    }
  }

  revalidateBusiness();
  revalidatePath("/", "layout");
  return { ok: true, message: "Mode aplikasi disimpan." };
}

export async function saveBusinessProfileAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = businessProfileSchema.safeParse({
    name: text(formData, "name"),
    contact: text(formData, "contact"),
    address: text(formData, "address"),
    bankName: text(formData, "bankName"),
    accountNumber: text(formData, "accountNumber"),
    accountHolder: text(formData, "accountHolder"),
    qrisLabel: text(formData, "qrisLabel"),
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  await prisma.businessProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data },
    update: parsed.data,
  });
  revalidateBusiness();
  return { ok: true, message: "Profil usaha tersimpan." };
}

export async function saveProductAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const id = text(formData, "id");
  const parsed = productSchema.safeParse({
    name: text(formData, "name"),
    kind: text(formData, "kind") || "product",
    price: numberField(formData, "price"),
    cost: numberField(formData, "cost") || 0,
    unit: text(formData, "unit") || "pcs",
    trackStock: flag(formData, "trackStock"),
    minStock: numberField(formData, "minStock") || 0,
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  if (id) {
    const existing = await prisma.businessProduct.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return { ok: false, error: "Produk tidak ditemukan." };
    await prisma.businessProduct.update({ where: { id }, data: parsed.data });
  } else {
    const pro = await isPro(user);
    if (!pro) {
      const activeCount = await prisma.businessProduct.count({
        where: { userId: user.id, isArchived: false },
      });
      if (!canActivateProduct(pro, activeCount)) {
        return {
          ok: false,
          error: `${proFeatureMessage(PRO_FEATURES.unlimitedProducts)} (aktif ${activeCount} dari ${activeProductLimit(false)}.)`,
        };
      }
    }
    await prisma.businessProduct.create({ data: { userId: user.id, ...parsed.data } });
  }

  revalidateBusiness();
  return { ok: true, message: id ? "Produk diperbarui." : "Produk ditambahkan." };
}

export async function setProductArchivedAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  const id = String(formData.get("id") ?? "");
  const archived = String(formData.get("archived") ?? "") === "1";
  const product = await prisma.businessProduct.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!product) return;
  if (!archived) {
    const pro = await isPro(user);
    if (!pro) {
      const activeCount = await prisma.businessProduct.count({
        where: { userId: user.id, isArchived: false },
      });
      if (!canActivateProduct(pro, activeCount)) {
        redirect(`/langganan?fitur=${PRO_FEATURES.unlimitedProducts}`);
      }
    }
  }
  await prisma.businessProduct.update({ where: { id }, data: { isArchived: archived } });
  revalidateBusiness();
}

/** Kulakan: satu pengeluaran + satu mutasi masuk, memakai id pengeluaran sebagai kunci. */
export async function restockAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = restockSchema.safeParse({
    productId: text(formData, "productId"),
    qty: numberField(formData, "qty"),
    unitCost: numberField(formData, "unitCost"),
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const product = await prisma.businessProduct.findFirst({
    where: { id: parsed.data.productId, userId: user.id },
    select: { id: true, name: true },
  });
  if (!product) return { ok: false, error: "Produk tidak ditemukan." };

  const total = parsed.data.qty * parsed.data.unitCost;
  const expenseId = randomUUID();
  const settings = await prisma.user.findUnique({ where: { id: user.id }, select: { businessType: true } });
  const template = getTemplate(settings?.businessType);
  const category = template.expenseCategories[0] ?? "Kulakan";

  await prisma.businessExpense.create({
    data: {
      id: expenseId,
      userId: user.id,
      category,
      amount: total,
      date: new Date(),
      note: parsed.data.note || `Kulakan ${product.name} ${parsed.data.qty}`,
    },
  });

  const draft = restockDraft({
    productId: product.id,
    qty: parsed.data.qty,
    unitCost: parsed.data.unitCost,
    expenseId,
    note: parsed.data.note || undefined,
  });
  await prisma.stockMovement.create({
    data: {
      userId: user.id,
      productId: draft.productId,
      delta: draft.delta,
      reason: draft.reason,
      refType: "expense",
      refId: draft.refId,
      unitCost: draft.unitCost,
      note: draft.note,
    },
  });

  if (parsed.data.unitCost > 0) {
    await prisma.businessProduct.update({ where: { id: product.id }, data: { cost: parsed.data.unitCost } });
  }

  revalidateBusiness(["/usaha/stok"]);
  return { ok: true, message: `Stok ${product.name} bertambah ${parsed.data.qty}. Biaya ${formatRupiah(total)} tercatat.` };
}

export async function adjustStockAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = stockAdjustSchema.safeParse({
    productId: text(formData, "productId"),
    delta: numberField(formData, "delta"),
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const product = await prisma.businessProduct.findFirst({
    where: { id: parsed.data.productId, userId: user.id },
    select: { id: true },
  });
  if (!product) return { ok: false, error: "Produk tidak ditemukan." };

  await prisma.stockMovement.create({
    data: {
      userId: user.id,
      productId: product.id,
      delta: parsed.data.delta,
      reason: "adjust",
      refType: "manual",
      refId: randomUUID(),
      note: parsed.data.note || undefined,
    },
  });
  revalidateBusiness(["/usaha/stok"]);
  return { ok: true, message: "Stok disesuaikan." };
}

export async function saveCustomerAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const id = text(formData, "id");
  const parsed = customerSchema.safeParse({
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  if (id) {
    const existing = await prisma.businessCustomer.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return { ok: false, error: "Pelanggan tidak ditemukan." };
    await prisma.businessCustomer.update({ where: { id }, data: parsed.data });
  } else {
    await prisma.businessCustomer.upsert({
      where: { userId_name: { userId: user.id, name: parsed.data.name } },
      create: { userId: user.id, ...parsed.data },
      update: { phone: parsed.data.phone, note: parsed.data.note },
    });
  }

  revalidateBusiness();
  return { ok: true, message: "Pelanggan tersimpan." };
}

/**
 * Simpan penjualan. Idempoten lewat `clientKey`: kirim ulang kunci yang sama
 * mengembalikan nota yang sudah ada, bukan membuat nota kedua.
 * Penjualan + item + pembayaran masuk lewat satu nested create.
 */
export async function createSaleAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();

  let itemsRaw: unknown = [];
  try {
    itemsRaw = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, error: "Keranjang tidak valid." };
  }

  const parsed = saleSchema.safeParse({
    clientKey: text(formData, "clientKey"),
    customerId: text(formData, "customerId"),
    customerName: text(formData, "customerName"),
    items: itemsRaw,
    discountType: text(formData, "discountType") || "rp",
    discountValue: numberField(formData, "discountValue") || 0,
    paymentMethod: text(formData, "paymentMethod") || "cash",
    paidAmount: numberField(formData, "paidAmount") || 0,
    note: text(formData, "note"),
    dueAt: text(formData, "dueAt"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const input = parsed.data;

  const existing = await prisma.businessSale.findFirst({
    where: { userId: user.id, clientKey: input.clientKey },
    select: { id: true },
  });
  if (existing) return { ok: true, saleId: existing.id, message: "Transaksi sudah tersimpan." };

  // Harga & HPP diambil dari produk milik pengguna, bukan dari kiriman browser.
  const productIds = [...new Set(input.items.map((item) => item.productId).filter(Boolean))] as string[];
  const products = await prisma.businessProduct.findMany({
    where: { id: { in: productIds }, userId: user.id },
    select: { id: true, name: true, price: true, cost: true, unit: true, trackStock: true },
  });
  const productMap = new Map(products.map((product) => [product.id, product]));

  const resolved = input.items.map((item) => {
    const product = item.productId ? productMap.get(item.productId) : undefined;
    return {
      productId: product?.id ?? null,
      name: product?.name ?? item.name,
      unit: product?.unit ?? item.unit,
      qty: item.qty,
      price: product?.price ?? item.price,
      cost: product?.cost ?? item.cost,
      trackStock: product?.trackStock ?? false,
    };
  });

  const totals = computeSaleTotals(resolved, { type: input.discountType, value: input.discountValue });
  if (totals.total <= 0) return { ok: false, error: "Total transaksi masih nol." };

  const customer = input.customerId
    ? await prisma.businessCustomer.findFirst({ where: { id: input.customerId, userId: user.id } })
    : null;
  const customerName = customer?.name ?? (input.customerName || null);

  const paidAmount =
    input.paymentMethod === "kasbon"
      ? Math.min(input.paidAmount, totals.total)
      : input.paidAmount > 0
        ? Math.min(input.paidAmount, totals.total)
        : totals.total;

  const settings = await prisma.user.findUnique({
    where: { id: user.id },
    select: { businessType: true },
  });
  const template = getTemplate(settings?.businessType);
  const now = new Date();

  const dueAt = input.dueAt && isValidDateInput(input.dueAt) ? fromDateInputValue(input.dueAt) : null;

  const status = paymentStatus(totals.total, paidAmount);

  const written = await writeSale(user.id, {
    clientKey: input.clientKey,
    customerId: customer?.id ?? null,
    customerName,
    subtotal: totals.subtotal,
    discountType: input.discountType,
    discountValue: input.discountValue,
    discountAmount: totals.discountAmount,
    total: totals.total,
    costTotal: totals.costTotal,
    paidAmount,
    paymentMethod: input.paymentMethod,
    status,
    orderStatus: template.features.orders ? "received" : null,
    dueAt,
    note: input.note || null,
    date: now,
    lines: totals.lines.map((line) => ({
      productId: line.productId ?? null,
      name: line.name,
      unit: line.unit || "pcs",
      qty: line.qty,
      price: line.price,
      cost: line.cost,
      total: line.total,
      trackStock: line.productId ? productMap.get(line.productId)?.trackStock ?? false : false,
    })),
  });
  if (!written.ok) return { ok: false, error: written.error };

  revalidateBusiness([`/usaha/nota/${written.saleId}`]);
  return { ok: true, saleId: written.saleId, message: "Transaksi tersimpan." };
}

export async function addSalePaymentAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = salePaymentSchema.safeParse({
    saleId: text(formData, "saleId"),
    amount: numberField(formData, "amount"),
    method: text(formData, "method") || "cash",
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const sale = await prisma.businessSale.findFirst({
    where: { id: parsed.data.saleId, userId: user.id },
    select: { id: true, total: true, paidAmount: true, status: true },
  });
  if (!sale) return { ok: false, error: "Nota tidak ditemukan." };
  if (sale.status === "cancelled") return { ok: false, error: "Nota sudah dibatalkan." };

  const remaining = remainingDue(sale.total, sale.paidAmount);
  if (remaining <= 0) return { ok: false, error: "Nota ini sudah lunas." };
  const amount = Math.min(parsed.data.amount, remaining);

  await prisma.businessSalePayment.create({
    data: {
      saleId: sale.id,
      amount,
      method: parsed.data.method,
      note: parsed.data.note || null,
    },
  });

  const paid = sale.paidAmount + amount;
  await prisma.businessSale.update({
    where: { id: sale.id },
    data: { paidAmount: paid, status: paymentStatus(sale.total, paid) },
  });

  revalidateBusiness([`/usaha/nota/${sale.id}`]);
  return { ok: true, message: `Pembayaran ${formatRupiah(amount)} dicatat.` };
}

export async function cancelSaleAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = cancelSaleSchema.safeParse({
    saleId: text(formData, "saleId"),
    reason: text(formData, "reason"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const sale = await prisma.businessSale.findFirst({
    where: { id: parsed.data.saleId, userId: user.id },
    include: { items: true },
  });
  if (!sale) return { ok: false, error: "Nota tidak ditemukan." };
  if (sale.status === "cancelled") return { ok: true, message: "Nota sudah dibatalkan sebelumnya." };

  await prisma.businessSale.update({
    where: { id: sale.id },
    data: {
      status: "cancelled",
      cancelledAt: new Date(),
      cancelReason: parsed.data.reason || "Dibatalkan pengguna",
    },
  });

  const products = await prisma.businessProduct.findMany({
    where: { id: { in: sale.items.map((item) => item.productId).filter(Boolean) as string[] }, userId: user.id },
    select: { id: true, trackStock: true },
  });
  const trackMap = new Map(products.map((product) => [product.id, product.trackStock]));

  const drafts = sale.items
    .filter((item) => item.productId && trackMap.get(item.productId))
    .map((item) => ({
      productId: item.productId as string,
      delta: item.qty,
      reason: "cancel" as const,
      refId: `${sale.id}:${item.id}`,
      unitCost: item.cost,
    }));

  if (drafts.length > 0) {
    const existing = await prisma.stockMovement.findMany({
      where: { userId: user.id, refId: { in: drafts.map((draft) => draft.refId) } },
      select: { productId: true, reason: true, refId: true },
    });
    const pending = pendingMovements(drafts, existing);
    if (pending.length > 0) {
      await prisma.stockMovement.createMany({
        data: pending.map((draft) => ({
          userId: user.id,
          productId: draft.productId,
          delta: draft.delta,
          reason: draft.reason,
          refType: "sale_item",
          refId: draft.refId,
          unitCost: draft.unitCost,
        })),
      });
    }
  }

  revalidateBusiness([`/usaha/nota/${sale.id}`]);
  return { ok: true, message: "Nota dibatalkan dan stok dikembalikan." };
}

export async function updateOrderStatusAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  const saleId = String(formData.get("saleId") ?? "");
  const next = String(formData.get("status") ?? "");
  if (!isOrderStatus(next)) return;

  const sale = await prisma.businessSale.findFirst({
    where: { id: saleId, userId: user.id },
    select: { id: true, orderStatus: true },
  });
  if (!sale || !canTransitionOrder(sale.orderStatus, next)) return;

  await prisma.businessSale.update({
    where: { id: sale.id },
    data: {
      orderStatus: next,
      ...(next === "picked" ? { pickedAt: new Date() } : {}),
    },
  });
  revalidateBusiness([`/usaha/nota/${sale.id}`]);
}

export async function saveExpenseAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const dateInput = text(formData, "date");
  const parsed = expenseSchema.safeParse({
    category: text(formData, "category"),
    amount: numberField(formData, "amount"),
    date: dateInput,
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  await prisma.businessExpense.create({
    data: {
      userId: user.id,
      category: parsed.data.category,
      amount: parsed.data.amount,
      date: dateInput && isValidDateInput(dateInput) ? fromDateInputValue(dateInput) : new Date(),
      note: parsed.data.note || null,
    },
  });

  revalidateBusiness(["/usaha/lainnya"]);
  return { ok: true, message: "Pengeluaran tercatat." };
}

export async function saveCashCloseAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  if (!(await isPro(user))) {
    return { ok: false, error: proFeatureMessage(PRO_FEATURES.cashClose) ?? "Tutup kasir termasuk fitur Pro." };
  }
  const parsed = cashCloseSchema.safeParse({
    countedCash: numberField(formData, "countedCash"),
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const now = new Date();
  const start = startOfWIBDay(now);
  const end = endOfWIBDay(now);
  const [payments, expenses] = await Promise.all([
    prisma.businessSalePayment.findMany({
      where: { method: "cash", paidAt: { gte: start, lte: end }, sale: { userId: user.id } },
      select: { amount: true },
    }),
    prisma.businessExpense.findMany({
      where: { userId: user.id, date: { gte: start, lte: end } },
      select: { amount: true },
    }),
  ]);

  const summary = cashCloseSummary({
    cashSales: payments.reduce((sum, payment) => sum + payment.amount, 0),
    cashExpenses: expenses.reduce((sum, expense) => sum + expense.amount, 0),
    countedCash: parsed.data.countedCash,
  });

  const day = wibDayKey(now);
  await prisma.businessCashClose.upsert({
    where: { userId_day: { userId: user.id, day } },
    create: {
      userId: user.id,
      day,
      expectedCash: summary.expectedCash,
      countedCash: parsed.data.countedCash,
      difference: summary.difference,
      note: parsed.data.note || null,
    },
    update: {
      expectedCash: summary.expectedCash,
      countedCash: parsed.data.countedCash,
      difference: summary.difference,
      note: parsed.data.note || null,
    },
  });

  revalidateBusiness(["/usaha/lainnya"]);
  return {
    ok: true,
    message:
      summary.difference === 0
        ? "Kas pas. Catatan tutup kasir tersimpan."
        : `Selisih ${formatRupiah(Math.abs(summary.difference))} (${summary.status}). Tersimpan.`,
  };
}
