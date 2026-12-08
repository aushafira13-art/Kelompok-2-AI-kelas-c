import "server-only";
import { eventBudgetDb, toBudgetView, type EventBudgetView } from "@/lib/eventbudget/store";

const SELECT = {
  id: true,
  name: true,
  eventType: true,
  participants: true,
  reservePercent: true,
  createdAt: true,
  updatedAt: true,
  components: {
    select: { id: true, name: true, kind: true, amount: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
};

export async function listEventBudgets(userId: string): Promise<EventBudgetView[]> {
  const rows = await eventBudgetDb.eventBudget.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }],
    select: SELECT,
  });
  return rows.map(toBudgetView);
}

export async function getEventBudget(userId: string, id: string): Promise<EventBudgetView | null> {
  const row = await eventBudgetDb.eventBudget.findFirst({
    where: { id, userId },
    select: SELECT,
  });
  return row ? toBudgetView(row) : null;
}
