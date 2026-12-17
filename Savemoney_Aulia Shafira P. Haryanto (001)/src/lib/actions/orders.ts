"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { fromDateInputValue, isValidDateInput, startOfWIBDay } from "@/lib/date";
import { fieldErrorsFrom } from "@/lib/validation";
import { orderSchema, orderStatusSchemaUpdate } from "@/lib/business/validation";
import { orderDb, type OrderWithItems } from "@/lib/business/orders-store";
import {
  buildOrderCode,
  canTransitionOrder,
  computeOrderTotals,
  isOrderStatus,
  orderClientKey,
  orderPaymentStatus,
  orderStatusLabel,
  type OrderStatus,
} from "@/lib/business/orders";
import { writeSale } from "@/lib/business/sale-writer";
import { nextSequence } from "@/lib/business/nota";
import { isPro, PRO_FEATURES, proFeatureMessage } from "@/lib/subscription/access";
import type { BusinessActionResult } from "@/lib/actions/business";

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function numberField(formData: FormData, key: string): number {
  const raw = text(formData, key).replace(/[^\d-]/g, "");
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

function revalidateOrders(orderId?: string, saleId?: string): void {
  revalidatePath("/usaha/pesanan");
  revalidatePath("/usaha");
  revalidatePath("/usaha/laporan");
  if (orderId) revalidatePath(`/usaha/pesanan/${orderId}`);
  if (saleId) revalidatePath(`/usaha/nota/${saleId}`);
}

type OrderLineInput = { productId: string; qty: number };

/**
 * Simpan pre-order baru. Harga & HPP item disalin dari produk saat pesanan
 * dibuat, jadi perubahan harga belakangan tidak mengubah pesanan lama.
 */
export async function saveOrderAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  if (!(await isPro(user))) {
    return { ok: false, error: proFeatureMessage(PRO_FEATURES.preorder) ?? "Pre-order termasuk fitur Pro." };
  }

  let itemsRaw: unknown = [];
  try {
    itemsRaw = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { ok: false, error: "Daftar item tidak valid." };
  }

  const parsed = orderSchema.safeParse({
    customerId: text(formData, "customerId"),
    customerName: text(formData, "customerName"),
    customerPhone: text(formData, "customerPhone"),
    pickupAt: text(formData, "pickupAt"),
    deliveryType: text(formData, "deliveryType") || "pickup",
    items: itemsRaw,
    dpAmount: numberField(formData, "dpAmount"),
    dpMethod: text(formData, "dpMethod") || "cash",
    note: text(formData, "note"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const input = parsed.data;

  if (!isValidDateInput(input.pickupAt)) {
    return { ok: false, fieldErrors: { pickupAt: "Tanggal tidak valid" } };
  }
  const pickupAt = fromDateInputValue(input.pickupAt);

  const requested = input.items as OrderLineInput[];
  const productIds = [...new Set(requested.map((item) => item.productId))];
  const products = await prisma.businessProduct.findMany({
    where: { id: { in: productIds }, userId: user.id, isArchived: false },
    select: { id: true, name: true, price: true, cost: true, unit: true },
  });
  const productMap = new Map(products.map((product) => [product.id, product]));

  const lines = requested
    .map((item) => {
      const product = productMap.get(item.productId);
      if (!product) return null;
      const qty = Math.max(1, Math.trunc(item.qty));
      return {
        productId: product.id,
        name: product.name,
        unit: product.unit,
        qty,
        price: product.price,
        cost: product.cost,
        total: qty * product.price,
      };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);

  if (lines.length === 0) return { ok: false, error: "Pilih minimal satu item yang masih aktif." };

  const totals = computeOrderTotals(lines);
  if (totals.total <= 0) return { ok: false, error: "Total pesanan masih nol. Isi harga produk dulu." };

  const customer = input.customerId
    ? await prisma.businessCustomer.findFirst({ where: { id: input.customerId, userId: user.id } })
    : null;
  if (input.customerId && !customer) return { ok: false, error: "Pelanggan tidak ditemukan." };

  const customerName = customer?.name ?? input.customerName;
  const customerPhone = customer?.phone ?? input.customerPhone ?? null;
  const dpAmount = Math.min(input.dpAmount, totals.total);

  const now = new Date();
  const dayStart = startOfWIBDay(now);
  const lastOrder = await orderDb.businessOrder.findFirst<{ code: string }>({
    where: { userId: user.id, createdAt: { gte: dayStart } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  let orderId = "";
  for (let attempt = 0; attempt < 3 && !orderId; attempt += 1) {
    try {
      const created = await orderDb.businessOrder.create<{ id: string }>({
        data: {
          userId: user.id,
          code: buildOrderCode(now, nextSequence(lastOrder?.code) + attempt),
          customerId: customer?.id ?? null,
          customerName,
          customerPhone,
          pickupAt,
          deliveryType: input.deliveryType,
          subtotal: totals.subtotal,
          total: totals.total,
          costTotal: totals.costTotal,
          dpAmount,
          dpMethod: input.dpMethod,
          status: "baru",
          note: input.note || null,
          items: {
            create: lines.map((line) => ({
              productId: line.productId,
              name: line.name,
              unit: line.unit || "pcs",
              qty: line.qty,
              price: line.price,
              cost: line.cost,
              total: line.total,
            })),
          },
        },
        select: { id: true },
      });
      orderId = created.id;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "P2002" && attempt < 2) continue;
      if (code === "P2002") return { ok: false, error: "Nomor pesanan bentrok. Coba simpan lagi." };
      throw error;
    }
  }

  if (!orderId) return { ok: false, error: "Gagal menyimpan pesanan. Coba lagi." };

  revalidateOrders(orderId);
  return { ok: true, orderId, message: "Pesanan tersimpan." };
}

/**
 * Ubah status pesanan. Saat `selesai`, penjualan dibuat lewat `writeSale`
 * dengan kunci `order:<id>` sehingga pengulangan tidak menggandakan nota.
 * DP dicatat sebagai pembayaran sebagian (status partial/unpaid/paid).
 */
async function applyOrderStatus(
  userId: string,
  orderId: string,
  next: OrderStatus,
  reason: string,
): Promise<BusinessActionResult> {
  const order = await orderDb.businessOrder.findFirst<OrderWithItems>({
    where: { id: orderId, userId },
    include: { items: true },
  });
  if (!order) return { ok: false, error: "Pesanan tidak ditemukan." };

  if (order.status === "selesai") {
    return { ok: true, message: "Pesanan sudah selesai sebelumnya.", saleId: order.saleId ?? undefined };
  }
  if (!canTransitionOrder(order.status, next)) {
    return { ok: false, error: "Status tidak bisa dilompati. Maju satu langkah atau batalkan." };
  }

  const now = new Date();

  if (next === "selesai") {
    const products = await prisma.businessProduct.findMany({
      where: { id: { in: order.items.map((item) => item.productId).filter(Boolean) as string[] }, userId },
      select: { id: true, trackStock: true },
    });
    const trackMap = new Map(products.map((product) => [product.id, product.trackStock]));
    const paidAmount = Math.min(order.dpAmount, order.total);

    const written = await writeSale(userId, {
      clientKey: orderClientKey(order.id),
      customerId: order.customerId,
      customerName: order.customerName,
      subtotal: order.subtotal,
      discountType: "rp",
      discountValue: 0,
      discountAmount: 0,
      total: order.total,
      costTotal: order.costTotal,
      paidAmount,
      paymentMethod: order.dpMethod,
      status: orderPaymentStatus(order.total, paidAmount),
      orderStatus: null,
      dueAt: null,
      note: order.note ? `Pesanan ${order.code} · ${order.note}` : `Pesanan ${order.code}`,
      date: now,
      lines: order.items.map((item) => ({
        productId: item.productId,
        name: item.name,
        unit: item.unit,
        qty: item.qty,
        price: item.price,
        cost: item.cost,
        total: item.total,
        trackStock: item.productId ? trackMap.get(item.productId) ?? false : false,
      })),
    });
    if (!written.ok) return { ok: false, error: written.error };

    await orderDb.businessOrder.update({
      where: { id: order.id },
      data: { status: "selesai", completedAt: now, saleId: written.saleId },
    });

    revalidateOrders(order.id, written.saleId);
    return { ok: true, orderId: order.id, saleId: written.saleId, message: "Pesanan selesai dan nota dibuat." };
  }

  await orderDb.businessOrder.update({
    where: { id: order.id },
    data: {
      status: next,
      ...(next === "batal" ? { cancelledAt: now, cancelReason: reason || "Dibatalkan pengguna" } : {}),
    },
  });

  revalidateOrders(order.id);
  return { ok: true, orderId: order.id, message: `Status pesanan jadi ${orderStatusLabel(next)}.` };
}

/** Untuk form di halaman detail (useActionState). */
export async function updateOrderStatusAction(
  _prev: BusinessActionResult | null,
  formData: FormData,
): Promise<BusinessActionResult> {
  const user = await requireOnboardedUser();
  const parsed = orderStatusSchemaUpdate.safeParse({
    orderId: text(formData, "orderId"),
    status: text(formData, "status"),
    reason: text(formData, "reason"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  return applyOrderStatus(user.id, parsed.data.orderId, parsed.data.status, parsed.data.reason);
}

/** Untuk tombol cepat di daftar pesanan (server form). */
export async function advanceOrderAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  const orderId = text(formData, "orderId");
  const status = text(formData, "status");
  if (!orderId || !isOrderStatus(status)) return;
  await applyOrderStatus(user.id, orderId, status, text(formData, "reason"));
}
