import { prisma } from "@/lib/db";
import { computeBudgetTotals, type BudgetComponent, type BudgetTotals } from "./calc";

export type EventBudgetItemRecord = {
  id: string;
  name: string;
  kind: string;
  amount: number;
  sortOrder: number;
};

export type EventBudgetRecord = {
  id: string;
  name: string;
  eventType: string;
  participants: number;
  reservePercent: number;
  createdAt: Date;
  updatedAt: Date;
  components: EventBudgetItemRecord[];
};

export type EventBudgetView = Omit<EventBudgetRecord, "components"> & {
  components: BudgetComponent[];
  totals: BudgetTotals;
};

type EventBudgetDelegate = {
  findMany(args: unknown): Promise<EventBudgetRecord[]>;
  findFirst(args: unknown): Promise<EventBudgetRecord | null>;
  create(args: unknown): Promise<{ id: string }>;
  update(args: unknown): Promise<unknown>;
  deleteMany(args: unknown): Promise<{ count: number }>;
};

type EventBudgetItemDelegate = {
  create(args: unknown): Promise<{ id: string }>;
  deleteMany(args: unknown): Promise<{ count: number }>;
};

/**
 * Prisma client baru punya model ini setelah `prisma generate` untuk migrasi
 * anggaran acara. Cast ini menjaga typecheck tetap jalan sebelum itu; hapus
 * begitu client sudah di-generate ulang.
 */
export const eventBudgetDb = prisma as unknown as {
  eventBudget: EventBudgetDelegate;
  eventBudgetItem: EventBudgetItemDelegate;
};

export function toBudgetComponent(item: EventBudgetItemRecord): BudgetComponent {
  return {
    name: item.name,
    kind: item.kind === "fixed" ? "fixed" : "per_person",
    amount: item.amount,
  };
}

export function toBudgetView(record: EventBudgetRecord): EventBudgetView {
  const components = [...record.components]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(toBudgetComponent);
  const totals = computeBudgetTotals({
    participants: record.participants,
    reservePercent: record.reservePercent,
    components,
  });
  return { ...record, components, totals };
}
