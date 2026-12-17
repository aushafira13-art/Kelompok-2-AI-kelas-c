/**
 * Logika murni anggaran acara. Semua nominal rupiah dibulatkan ke bilangan bulat
 * supaya tidak ada pecahan sen yang bikin total beda tipis dengan kuitansi.
 */

/** Dana cadangan default 10% dari subtotal. */
export const DEFAULT_RESERVE_PERCENT = 10;

/** Skenario peserta yang selalu ditampilkan di simulasi. */
export const SIMULATION_COUNTS = [50, 75, 100] as const;

/** Harga tiket dibulatkan ke atas per Rp500 supaya angkanya enak dijual. */
export const TICKET_ROUNDING = 500;

/** "per_person" = biaya dikali jumlah peserta, "fixed" = sekali bayar. */
export type ComponentKind = "per_person" | "fixed";

export type BudgetComponent = {
  name: string;
  kind: ComponentKind;
  amount: number;
};

export type BudgetTotals = {
  /** Jumlah biaya per orang untuk satu peserta. */
  perPersonSum: number;
  /** Jumlah biaya tetap (tidak tergantung peserta). */
  fixedSum: number;
  subtotal: number;
  reservePercent: number;
  reserveAmount: number;
  total: number;
  /** Total dibagi peserta, dibulatkan ke atas. 0 bila peserta 0. */
  perParticipant: number;
  /** Harga tiket minimum agar impas, dibulatkan ke atas per Rp500. */
  ticketPrice: number;
};

export type SimulationRow = {
  participants: number;
  subtotal: number;
  total: number;
  perParticipant: number;
  ticketPrice: number;
};

const toRupiah = (value: number) => (Number.isFinite(value) ? Math.round(value) : 0);

const toCount = (value: number) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Bulatkan ke atas ke kelipatan `step` (default Rp500). */
export function roundUpTo(value: number, step = TICKET_ROUNDING): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const safeStep = step > 0 ? Math.round(step) : 1;
  return Math.ceil(value / safeStep) * safeStep;
}

/** Harga tiket minimum agar impas: total dibagi peserta, lalu dibulatkan ke atas. */
export function minimumTicketPrice(total: number, participants: number, step = TICKET_ROUNDING): number {
  const people = toCount(participants);
  if (people === 0) return 0;
  return roundUpTo(toRupiah(total) / people, step);
}

export function computeBudgetTotals(input: {
  participants: number;
  reservePercent: number;
  components: BudgetComponent[];
}): BudgetTotals {
  const participants = toCount(input.participants);
  const reservePercent = clampPercent(input.reservePercent);

  let perPersonSum = 0;
  let fixedSum = 0;
  for (const component of input.components) {
    const amount = toRupiah(component.amount);
    if (component.kind === "fixed") fixedSum += amount;
    else perPersonSum += amount;
  }

  const subtotal = perPersonSum * participants + fixedSum;
  const reserveAmount = toRupiah((subtotal * reservePercent) / 100);
  const total = subtotal + reserveAmount;

  return {
    perPersonSum,
    fixedSum,
    subtotal,
    reservePercent,
    reserveAmount,
    total,
    perParticipant: participants > 0 ? Math.ceil(total / participants) : 0,
    ticketPrice: minimumTicketPrice(total, participants),
  };
}

/** Simulasi total biaya untuk beberapa jumlah peserta (default 50/75/100). */
export function simulateParticipants(
  components: BudgetComponent[],
  reservePercent: number,
  counts: readonly number[] = SIMULATION_COUNTS,
): SimulationRow[] {
  return counts.map((participants) => {
    const totals = computeBudgetTotals({ participants, reservePercent, components });
    return {
      participants,
      subtotal: totals.subtotal,
      total: totals.total,
      perParticipant: totals.perParticipant,
      ticketPrice: totals.ticketPrice,
    };
  });
}

/** Baris CSV untuk satu anggaran: komponen, lalu ringkasan. */
export function budgetCsvRows(input: {
  name: string;
  eventType: string;
  participants: number;
  reservePercent: number;
  components: BudgetComponent[];
}): string[][] {
  const totals = computeBudgetTotals(input);
  const rows: string[][] = [["Komponen", "Jenis", "Nominal (Rp)", "Total (Rp)"]];
  for (const component of input.components) {
    const amount = toRupiah(component.amount);
    const total = component.kind === "fixed" ? amount : amount * toCount(input.participants);
    rows.push([component.name, component.kind === "fixed" ? "Tetap" : "Per orang", String(amount), String(total)]);
  }
  rows.push([]);
  rows.push(["Acara", input.name]);
  rows.push(["Jenis acara", input.eventType]);
  rows.push(["Jumlah peserta", String(toCount(input.participants))]);
  rows.push(["Subtotal", String(totals.subtotal)]);
  rows.push([`Dana cadangan (${totals.reservePercent}%)`, String(totals.reserveAmount)]);
  rows.push(["Total", String(totals.total)]);
  rows.push(["Biaya per peserta", String(totals.perParticipant)]);
  rows.push(["Harga tiket minimum", String(totals.ticketPrice)]);
  for (const row of simulateParticipants(input.components, input.reservePercent)) {
    rows.push([
      `Simulasi ${row.participants} peserta`,
      String(row.total),
      `per peserta ${row.perParticipant}`,
      `tiket ${row.ticketPrice}`,
    ]);
  }
  return rows;
}

/** CSV dengan pemisah koma, escape tanda kutip dan baris baru. */
export function toCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? "");
          return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(","),
    )
    .join("\r\n");
}
