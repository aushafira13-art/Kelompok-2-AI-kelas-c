import "server-only";
import { prisma } from "@/lib/db";
import { paymentStatus, type PaymentStatus } from "@/lib/splitbill/status";
import { reminderStage, type ReminderStage } from "@/lib/splitbill/reminders";

export type SplitBillListRow = {
  id: string;
  title: string;
  date: Date;
  totalAmount: number;
  participantCount: number;
  paidAmount: number;
  remainingAmount: number;
  status: PaymentStatus;
  unpaidCount: number;
  reminderCount: number;
  reminderStage: ReminderStage;
};

/** Ringkasan semua split bill milik pengguna, terbaru dulu. */
export async function listSplitBills(userId: string): Promise<SplitBillListRow[]> {
  const rows = await prisma.splitBill.findMany({
    where: { userId },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      date: true,
      totalAmount: true,
      participants: {
        select: {
          shareAmount: true,
          isHost: true,
          debt: { select: { payments: { select: { amount: true } } } },
        },
      },
    },
  });

  const now = new Date();

  return rows.map((row) => {
    let paidAmount = 0;
    let unpaidCount = 0;
    let reminderCount = 0;
    let worstStage: ReminderStage = "none";

    for (const participant of row.participants) {
      const paid = (participant.debt?.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0);
      const capped = Math.min(participant.shareAmount, paid);
      paidAmount += capped;

      if (paymentStatus(participant.shareAmount, capped) !== "paid") {
        unpaidCount += 1;
        const stage = reminderStage({
          createdAt: row.date,
          now,
          amount: participant.shareAmount,
          paidAmount: capped,
        });
        if (stage.needsReminder) {
          reminderCount += 1;
          if (stage.stage === "h7") worstStage = "h7";
          else if (worstStage === "none") worstStage = "h3";
        }
      }
    }

    return {
      id: row.id,
      title: row.title,
      date: row.date,
      totalAmount: row.totalAmount,
      participantCount: row.participants.length,
      paidAmount,
      remainingAmount: Math.max(0, row.totalAmount - paidAmount),
      status: paymentStatus(row.totalAmount, paidAmount),
      unpaidCount,
      reminderCount,
      reminderStage: worstStage,
    };
  });
}

export type SplitBillDetail = {
  id: string;
  title: string;
  date: Date;
  splitMode: string;
  subtotal: number;
  taxPercent: number;
  servicePercent: number;
  taxAmount: number;
  serviceAmount: number;
  totalAmount: number;
  note: string | null;
  participants: {
    id: string;
    name: string;
    isHost: boolean;
    shareAmount: number;
    phone: string | null;
    paidAmount: number;
    remaining: number;
    status: PaymentStatus;
    debtId: string | null;
    payments: { id: string; amount: number; paidAt: Date; note: string | null }[];
  }[];
  items: { id: string; name: string; amount: number; participantNames: string[] }[];
};

/** Detail satu split bill, hanya bila milik pengguna. */
export async function getSplitBill(userId: string, id: string): Promise<SplitBillDetail | null> {
  const bill = await prisma.splitBill.findFirst({
    where: { id, userId },
    select: {
      id: true,
      title: true,
      date: true,
      splitMode: true,
      subtotal: true,
      taxPercent: true,
      servicePercent: true,
      taxAmount: true,
      serviceAmount: true,
      totalAmount: true,
      note: true,
      participants: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          isHost: true,
          shareAmount: true,
          contact: { select: { phone: true } },
          debt: {
            select: {
              id: true,
              payments: {
                orderBy: { paidAt: "asc" },
                select: { id: true, amount: true, paidAt: true, note: true },
              },
            },
          },
        },
      },
      items: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          amount: true,
          shares: { select: { participant: { select: { name: true } } } },
        },
      },
    },
  });

  if (!bill) return null;

  return {
    ...bill,
    participants: bill.participants.map((participant) => {
      const paidAmount = (participant.debt?.payments ?? []).reduce((sum, p) => sum + p.amount, 0);
      const capped = Math.min(participant.shareAmount, paidAmount);
      return {
        id: participant.id,
        name: participant.name,
        isHost: participant.isHost,
        shareAmount: participant.shareAmount,
        phone: participant.contact?.phone ?? null,
        paidAmount: capped,
        remaining: Math.max(0, participant.shareAmount - capped),
        status: paymentStatus(participant.shareAmount, capped),
        debtId: participant.debt?.id ?? null,
        payments: participant.debt?.payments ?? [],
      };
    }),
    items: bill.items.map((item) => ({
      id: item.id,
      name: item.name,
      amount: item.amount,
      participantNames: item.shares.map((share) => share.participant.name),
    })),
  };
}

export type ContactRow = {
  id: string;
  name: string;
  phone: string | null;
  note: string | null;
  billCount: number;
  openDebt: number;
};

export async function listContacts(userId: string): Promise<ContactRow[]> {
  const rows = await prisma.contact.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      phone: true,
      note: true,
      _count: { select: { participants: true } },
      debts: {
        select: { amount: true, payments: { select: { amount: true } } },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    note: row.note,
    billCount: row._count.participants,
    openDebt: row.debts.reduce((sum, debt) => {
      const paid = debt.payments.reduce((total, payment) => total + payment.amount, 0);
      return sum + Math.max(0, debt.amount - paid);
    }, 0),
  }));
}

/** Info pembayaran tersimpan di UserSettings.paymentInfo (JSON). */
export async function getPaymentInfoRaw(userId: string): Promise<string | null> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { paymentInfo: true },
  });
  return settings?.paymentInfo ?? null;
}
