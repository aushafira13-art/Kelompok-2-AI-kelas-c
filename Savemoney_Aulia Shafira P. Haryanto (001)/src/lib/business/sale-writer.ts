import { prisma } from "@/lib/db";
import { endOfWIBDay, startOfWIBDay } from "@/lib/date";
import { buildSaleCode, nextSequence } from "./nota";
import { pendingMovements, saleStockDrafts } from "./stock";
import { getTemplate } from "./templates";

export type SaleWriteLine = {
  productId: string | null;
  name: string;
  unit: string;
  qty: number;
  price: number;
  cost: number;
  total: number;
  trackStock: boolean;
};

export type SaleWriteInput = {
  clientKey: string;
  customerId: string | null;
  customerName: string | null;
  subtotal: number;
  discountType: string;
  discountValue: number;
  discountAmount: number;
  total: number;
  costTotal: number;
  paidAmount: number;
  paymentMethod: string;
  status: string;
  orderStatus?: string | null;
  dueAt?: Date | null;
  note?: string | null;
  date?: Date;
  lines: SaleWriteLine[];
};

export type SaleWriteResult = { ok: true; saleId: string; created: boolean } | { ok: false; error: string };

/**
 * Satu-satunya jalur penulisan penjualan (kasir dan pesanan selesai).
 * Idempoten lewat `clientKey`; item + pembayaran masuk dalam satu nested create,
 * lalu mutasi stok ditulis dengan kunci unik supaya aman diulang. Tanpa
 * `$transaction` agar tetap jalan di D1.
 */
export async function writeSale(userId: string, input: SaleWriteInput): Promise<SaleWriteResult> {
  const existing = await prisma.businessSale.findFirst({
    where: { userId, clientKey: input.clientKey },
    select: { id: true },
  });
  if (existing) return { ok: true, saleId: existing.id, created: false };

  if (input.lines.length === 0) return { ok: false, error: "Tidak ada item untuk disimpan." };
  if (input.total <= 0) return { ok: false, error: "Total transaksi masih nol." };

  const settings = await prisma.user.findUnique({
    where: { id: userId },
    select: { businessType: true },
  });
  const template = getTemplate(settings?.businessType);

  const now = input.date ?? new Date();
  const dayStart = startOfWIBDay(now);
  const dayEnd = endOfWIBDay(now);
  const lastSale = await prisma.businessSale.findFirst({
    where: { userId, date: { gte: dayStart, lte: dayEnd } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  let saleId = "";
  let created = false;

  for (let attempt = 0; attempt < 3 && !saleId; attempt += 1) {
    const code = buildSaleCode(template.type, now, nextSequence(lastSale?.code) + attempt);
    try {
      const sale = await prisma.businessSale.create({
        data: {
          userId,
          clientKey: input.clientKey,
          code,
          date: now,
          customerId: input.customerId,
          customerName: input.customerName,
          subtotal: input.subtotal,
          discountType: input.discountType,
          discountValue: input.discountValue,
          discountAmount: input.discountAmount,
          total: input.total,
          costTotal: input.costTotal,
          paidAmount: input.paidAmount,
          paymentMethod: input.paymentMethod,
          status: input.status,
          orderStatus: input.orderStatus ?? null,
          dueAt: input.dueAt ?? null,
          note: input.note ?? null,
          items: {
            create: input.lines.map((line) => ({
              productId: line.productId,
              name: line.name,
              unit: line.unit || "pcs",
              qty: line.qty,
              price: line.price,
              cost: line.cost,
              total: line.total,
            })),
          },
          payments:
            input.paidAmount > 0
              ? {
                  create: [
                    {
                      amount: input.paidAmount,
                      method: input.paymentMethod === "kasbon" ? "cash" : input.paymentMethod,
                    },
                  ],
                }
              : undefined,
        },
        include: { items: { select: { id: true, productId: true, qty: true, cost: true } } },
      });
      saleId = sale.id;
      created = true;

      const drafts = saleStockDrafts(
        sale.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          name: "",
          qty: item.qty,
          price: 0,
          cost: item.cost,
          trackStock: input.lines.find((line) => line.productId === item.productId)?.trackStock ?? false,
        })),
      );
      if (drafts.length > 0) {
        const existingMovements = await prisma.stockMovement.findMany({
          where: { userId, refId: { in: drafts.map((draft) => draft.refId) } },
          select: { productId: true, reason: true, refId: true },
        });
        const pending = pendingMovements(drafts, existingMovements);
        if (pending.length > 0) {
          await prisma.stockMovement.createMany({
            data: pending.map((draft) => ({
              userId,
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
    } catch (error) {
      const code2 = (error as { code?: string }).code;
      if (code2 === "P2002" && attempt < 2) continue;
      if (code2 === "P2002") {
        // Bisa jadi kunci idempoten yang sama masuk lebih dulu: pakai nota itu.
        const raced = await prisma.businessSale.findFirst({
          where: { userId, clientKey: input.clientKey },
          select: { id: true },
        });
        if (raced) return { ok: true, saleId: raced.id, created: false };
        return { ok: false, error: "Nomor nota bentrok. Coba simpan lagi." };
      }
      throw error;
    }
  }

  if (!saleId) return { ok: false, error: "Gagal menyimpan nota. Coba lagi." };
  return { ok: true, saleId, created };
}
