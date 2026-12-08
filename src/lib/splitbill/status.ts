/** Status pembayaran peserta/utang, dihitung dari nominal vs yang sudah dibayar. */

export type PaymentStatus = "unpaid" | "partial" | "paid";

export function paymentStatus(amount: number, paid: number): PaymentStatus {
  const safeAmount = Math.max(0, Math.round(amount));
  const safePaid = Math.max(0, Math.round(paid));
  if (safeAmount === 0 || safePaid >= safeAmount) return "paid";
  if (safePaid <= 0) return "unpaid";
  return "partial";
}

export function statusLabel(status: PaymentStatus): string {
  if (status === "paid") return "Sudah bayar";
  if (status === "partial") return "Sebagian";
  return "Belum bayar";
}

export function statusTone(status: PaymentStatus): "success" | "warning" | "danger" {
  if (status === "paid") return "success";
  if (status === "partial") return "warning";
  return "danger";
}

export function remainingAmount(amount: number, paid: number): number {
  return Math.max(0, Math.round(amount) - Math.round(paid));
}

export type DebtDirection = "owed_to_me" | "i_owe";

export type DebtLike = {
  direction: string;
  amount: number;
  paidAmount: number;
};

export type DebtSummary = {
  /** Total yang orang lain masih utang ke aku. */
  owedToMe: number;
  /** Total yang masih aku utang ke orang lain. */
  iOwe: number;
  /** owedToMe - iOwe. Positif = orang lain masih berutang ke aku. */
  net: number;
  openCount: number;
  settledCount: number;
};

export function summarizeDebts(debts: DebtLike[]): DebtSummary {
  let owedToMe = 0;
  let iOwe = 0;
  let openCount = 0;
  let settledCount = 0;

  for (const debt of debts) {
    const remaining = remainingAmount(debt.amount, debt.paidAmount);
    if (remaining === 0) {
      settledCount += 1;
      continue;
    }
    openCount += 1;
    if (debt.direction === "i_owe") iOwe += remaining;
    else owedToMe += remaining;
  }

  return { owedToMe, iOwe, net: owedToMe - iOwe, openCount, settledCount };
}
