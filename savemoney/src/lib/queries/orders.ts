import { endOfWIBDay, fromDateInputValue, isValidDateInput, startOfWIBDay } from "@/lib/date";
import { wibDayKey } from "@/lib/business/range";
import { orderDb, type OrderWithItems } from "@/lib/business/orders-store";

export type OrderListRow = OrderWithItems & {
  customer: { name: string; phone: string | null } | null;
  sale: { id: string; code: string } | null;
};

/** Rentang satu hari WIB dari kunci `YYYY-MM-DD` (default hari ini). */
export function orderDayRange(dateKey: string | null | undefined): { start: Date; end: Date; key: string } {
  const base = dateKey && isValidDateInput(dateKey) ? fromDateInputValue(dateKey) : new Date();
  return { start: startOfWIBDay(base), end: endOfWIBDay(base), key: wibDayKey(base) };
}

/** Daftar pesanan per tanggal ambil/kirim, urut jam lalu waktu dibuat. */
export async function listOrdersByDay(userId: string, dateKey?: string | null) {
  const range = orderDayRange(dateKey);
  const orders = await orderDb.businessOrder.findMany<OrderListRow>({
    where: { userId, pickupAt: { gte: range.start, lte: range.end } },
    orderBy: [{ pickupAt: "asc" }, { createdAt: "asc" }],
    include: {
      items: { orderBy: { id: "asc" } },
      customer: { select: { name: true, phone: true } },
      sale: { select: { id: true, code: true } },
    },
  });
  return { ...range, orders };
}

export async function getOrderDetail(userId: string, orderId: string) {
  return orderDb.businessOrder.findFirst<OrderListRow>({
    where: { id: orderId, userId },
    include: {
      items: { orderBy: { id: "asc" } },
      customer: { select: { name: true, phone: true } },
      sale: { select: { id: true, code: true } },
    },
  });
}
