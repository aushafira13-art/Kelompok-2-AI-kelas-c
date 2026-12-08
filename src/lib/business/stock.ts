import type { SaleLineInput, StockMovementLike, StockReason } from "./types";

export type StockDraft = {
  productId: string;
  delta: number;
  reason: StockReason;
  refId: string;
  unitCost?: number;
  note?: string;
};

/** Stok tersedia = jumlah seluruh mutasi. Tidak ada kolom stok yang ditimpa. */
export function stockLevel(movements: Pick<StockMovementLike, "delta">[]): number {
  return movements.reduce((sum, movement) => sum + movement.delta, 0);
}

/** Peta stok per produk dari satu daftar mutasi. */
export function stockByProduct(movements: StockMovementLike[]): Map<string, number> {
  const levels = new Map<string, number>();
  for (const movement of movements) {
    levels.set(movement.productId, (levels.get(movement.productId) ?? 0) + movement.delta);
  }
  return levels;
}

export type StockProductLike = {
  id: string;
  name: string;
  unit: string;
  trackStock: boolean;
  minStock: number;
  isArchived?: boolean;
};

export type LowStockItem = StockProductLike & { stock: number; shortage: number };

/** Produk yang stoknya sudah menyentuh atau di bawah batas minimum. */
export function lowStockProducts(products: StockProductLike[], levels: Map<string, number>): LowStockItem[] {
  return products
    .filter((product) => product.trackStock && !product.isArchived)
    .map((product) => {
      const stock = levels.get(product.id) ?? 0;
      return { ...product, stock, shortage: Math.max(0, product.minStock - stock) };
    })
    .filter((product) => product.stock <= product.minStock)
    .sort((a, b) => a.stock - b.stock);
}

/**
 * Mutasi keluar untuk satu penjualan. `refId` memakai id baris penjualan
 * supaya pengulangan penyimpanan tidak menambah stok keluar dua kali.
 */
export function saleStockDrafts(
  lines: (SaleLineInput & { id: string; trackStock?: boolean })[],
): StockDraft[] {
  return lines
    .filter((line) => line.productId && line.trackStock && line.qty > 0)
    .map((line) => ({
      productId: line.productId as string,
      delta: -Math.trunc(line.qty),
      reason: "sale" as const,
      refId: line.id,
      unitCost: line.cost ?? 0,
    }));
}

/**
 * Mutasi balik saat penjualan dibatalkan. Kuncinya `refId` asli + ":cancel",
 * jadi pembatalan yang diulang tetap hanya mengembalikan stok sekali.
 */
export function cancelStockDrafts(
  saleId: string,
  lines: (SaleLineInput & { id: string; trackStock?: boolean })[],
): StockDraft[] {
  return lines
    .filter((line) => line.productId && line.trackStock && line.qty > 0)
    .map((line) => ({
      productId: line.productId as string,
      delta: Math.trunc(line.qty),
      reason: "cancel" as const,
      refId: `${saleId}:${line.id}`,
      unitCost: line.cost ?? 0,
    }));
}

/** Saring mutasi yang belum pernah ditulis, untuk penyimpanan idempoten. */
export function pendingMovements<T extends { productId: string; reason: string; refId: string }>(
  drafts: T[],
  existing: { productId: string; reason: string; refId: string }[],
): T[] {
  const seen = new Set(existing.map((movement) => `${movement.productId}|${movement.reason}|${movement.refId}`));
  return drafts.filter((draft) => !seen.has(`${draft.productId}|${draft.reason}|${draft.refId}`));
}

/** Stok masuk dari belanja kulakan, sekaligus menyimpan harga beli terbaru. */
export function restockDraft(params: {
  productId: string;
  qty: number;
  unitCost: number;
  expenseId: string;
  note?: string;
}): StockDraft {
  return {
    productId: params.productId,
    delta: Math.abs(Math.trunc(params.qty)),
    reason: "restock",
    refId: params.expenseId,
    unitCost: Math.max(0, Math.round(params.unitCost)),
    note: params.note,
  };
}

/** Penyesuaian manual (stok opname): delta boleh negatif. */
export function adjustDraft(params: {
  productId: string;
  delta: number;
  refId: string;
  note?: string;
}): StockDraft {
  return {
    productId: params.productId,
    delta: Math.trunc(params.delta),
    reason: "adjust",
    refId: params.refId,
    note: params.note,
  };
}

export function movementLabel(reason: string): string {
  switch (reason) {
    case "sale":
      return "Terjual";
    case "cancel":
      return "Batal jual";
    case "restock":
      return "Kulakan";
    case "adjust":
      return "Penyesuaian";
    case "waste":
      return "Sisa/terbuang";
    default:
      return reason;
  }
}
