import { prisma } from "@/lib/db";

/**
 * Akses Prisma untuk pesanan. Tipe ditulis manual karena `prisma generate`
 * belum dijalankan untuk model `BusinessOrder`; setelah migrasi + generate,
 * cast ini bisa dihapus dan diganti `prisma.businessOrder` biasa.
 */
export type OrderRecord = {
  id: string;
  userId: string;
  code: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string | null;
  pickupAt: Date;
  deliveryType: string;
  subtotal: number;
  total: number;
  costTotal: number;
  dpAmount: number;
  dpMethod: string;
  status: string;
  saleId: string | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type OrderItemRecord = {
  id: string;
  orderId: string;
  productId: string | null;
  name: string;
  unit: string;
  qty: number;
  price: number;
  cost: number;
  total: number;
};

export type OrderWithItems = OrderRecord & { items: OrderItemRecord[] };

type Args = Record<string, unknown>;

export const orderDb = prisma as unknown as {
  businessOrder: {
    findMany: <T = OrderWithItems>(args: Args) => Promise<T[]>;
    findFirst: <T = OrderWithItems>(args: Args) => Promise<T | null>;
    create: <T = { id: string }>(args: Args) => Promise<T>;
    update: <T = { id: string }>(args: Args) => Promise<T>;
    delete: <T = { id: string }>(args: Args) => Promise<T>;
  };
};
