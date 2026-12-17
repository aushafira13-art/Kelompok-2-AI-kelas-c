import "server-only";
import { prisma } from "@/lib/db";
import { paymentStatus, summarizeDebts, type DebtDirection, type PaymentStatus } from "@/lib/splitbill/status";

export type DebtPaymentRow = {
  id: string;
  amount: number;
  paidAt: Date;
  note: string | null;
};

export type DebtRow = {
  id: string;
  direction: DebtDirection;
  contactId: string | null;
  contactName: string;
  amount: number;
  paidAmount: number;
  remaining: number;
  status: PaymentStatus;
  description: string | null;
  dueDate: Date | null;
  createdAt: Date;
  splitBillId: string | null;
  splitBillTitle: string | null;
  payments: DebtPaymentRow[];
};

export type DebtLedger = {
  open: DebtRow[];
  settled: DebtRow[];
  summary: ReturnType<typeof summarizeDebts>;
};

export async function listDebts(userId: string): Promise<DebtLedger> {
  const rows = await prisma.debt.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      direction: true,
      contactId: true,
      contactName: true,
      amount: true,
      description: true,
      dueDate: true,
      createdAt: true,
      splitBillId: true,
      splitBill: { select: { title: true } },
      payments: {
        orderBy: { paidAt: "desc" },
        select: { id: true, amount: true, paidAt: true, note: true },
      },
    },
  });

  const mapped: DebtRow[] = rows.map((row) => {
    const paidAmount = Math.min(
      row.amount,
      row.payments.reduce((sum, payment) => sum + payment.amount, 0),
    );
    return {
      id: row.id,
      direction: row.direction === "i_owe" ? "i_owe" : "owed_to_me",
      contactId: row.contactId,
      contactName: row.contactName,
      amount: row.amount,
      paidAmount,
      remaining: Math.max(0, row.amount - paidAmount),
      status: paymentStatus(row.amount, paidAmount),
      description: row.description,
      dueDate: row.dueDate,
      createdAt: row.createdAt,
      splitBillId: row.splitBillId,
      splitBillTitle: row.splitBill?.title ?? null,
      payments: row.payments,
    };
  });

  return {
    open: mapped
      .filter((debt) => debt.status !== "paid")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    settled: mapped.filter((debt) => debt.status === "paid"),
    summary: summarizeDebts(mapped),
  };
}
