import {
  MAX_ITEMS,
  MAX_PARTICIPANTS,
  MAX_PERCENT,
  type SplitInput,
  type SplitItemResult,
  type SplitParticipantResult,
  type SplitResult,
} from "./types";

/**
 * Bagi `total` (rupiah bulat) ke beberapa bobot dengan metode sisa terbesar
 * (largest remainder). Hasil selalu berjumlah tepat `total`, deterministik,
 * dan selisih antar peserta maksimal Rp 1.
 */
export function allocate(total: number, weights: number[]): number[] {
  const count = weights.length;
  if (count === 0) return [];

  const safeTotal = Math.max(0, Math.round(total));
  const safeWeights = weights.map((weight) => Math.max(0, Number.isFinite(weight) ? weight : 0));
  const weightSum = safeWeights.reduce((sum, weight) => sum + weight, 0);

  // Tanpa bobot (mis. subtotal 0), bagi rata supaya tetap seimbang.
  if (weightSum <= 0) {
    const base = Math.floor(safeTotal / count);
    const rest = safeTotal - base * count;
    return safeWeights.map((_, index) => base + (index < rest ? 1 : 0));
  }

  const exact = safeWeights.map((weight) => (weight * safeTotal) / weightSum);
  const shares = exact.map((value) => Math.floor(value));
  const remainder = safeTotal - shares.reduce((sum, value) => sum + value, 0);

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (let step = 0; step < remainder; step += 1) {
    shares[order[step % count].index] += 1;
  }

  return shares;
}

/** Pajak/service dibulatkan ke rupiah terdekat dari subtotal. */
export function percentOf(amount: number, percent: number): number {
  const safePercent = Math.min(MAX_PERCENT, Math.max(0, Number.isFinite(percent) ? percent : 0));
  return Math.round((Math.max(0, amount) * safePercent) / 100);
}

/**
 * Hitung pembagian split bill. Tidak menyentuh database.
 *
 * Aturan:
 * - Mode "equal": subtotal dibagi rata ke semua peserta.
 * - Mode "items": tiap item dibagi rata ke peserta yang dipilih; sisa rupiah
 *   dibagikan berurutan sesuai urutan peserta agar konsisten.
 * - Pajak dan service dihitung dari subtotal, lalu dibagi proporsional
 *   terhadap bagian subtotal masing-masing peserta (bukan rata per orang).
 * - Jumlah semua bagian peserta selalu sama dengan total tagihan.
 */
export function computeSplit(input: SplitInput): SplitResult {
  const warnings: string[] = [];
  const participants = input.participants
    .map((participant) => ({
      key: participant.key,
      name: participant.name.trim(),
    }))
    .filter((participant) => participant.name.length > 0);

  if (participants.length === 0) {
    return {
      mode: input.mode,
      subtotal: 0,
      taxPercent: 0,
      servicePercent: 0,
      taxAmount: 0,
      serviceAmount: 0,
      totalAmount: 0,
      participants: [],
      items: [],
      warnings: ["Tambahkan minimal satu peserta."],
    };
  }

  if (participants.length > MAX_PARTICIPANTS) {
    warnings.push(`Maksimal ${MAX_PARTICIPANTS} peserta per tagihan.`);
  }

  const taxPercent = clampPercent(input.taxPercent);
  const servicePercent = clampPercent(input.servicePercent);
  if ((input.taxPercent ?? 0) !== taxPercent) {
    warnings.push("Persen pajak disesuaikan ke rentang 0–100.");
  }
  if ((input.servicePercent ?? 0) !== servicePercent) {
    warnings.push("Persen service charge disesuaikan ke rentang 0–100.");
  }

  const items = input.mode === "items" ? normalizeItems(input, participants, warnings) : [];

  const subtotal =
    input.mode === "items"
      ? items.reduce((sum, item) => sum + item.amount, 0)
      : Math.max(0, Math.round(input.total ?? 0));

  if (subtotal <= 0) {
    warnings.push("Total tagihan masih nol. Isi nominal dulu.");
  }

  const taxAmount = percentOf(subtotal, taxPercent);
  const serviceAmount = percentOf(subtotal, servicePercent);

  // Bagian subtotal per peserta.
  const baseShares = new Map<string, number>();
  if (input.mode === "items") {
    for (const participant of participants) baseShares.set(participant.key, 0);
    for (const item of items) {
      const keys = item.shares.map((share) => share.key);
      const amounts = allocate(
        item.amount,
        keys.map(() => 1),
      );
      item.shares.forEach((share, index) => {
        baseShares.set(share.key, (baseShares.get(share.key) ?? 0) + amounts[index]);
      });
    }
  } else {
    const amounts = allocate(
      subtotal,
      participants.map(() => 1),
    );
    participants.forEach((participant, index) => baseShares.set(participant.key, amounts[index]));
  }

  const baseValues = participants.map((participant) => baseShares.get(participant.key) ?? 0);
  const taxShares = allocate(taxAmount, baseValues);
  const serviceShares = allocate(serviceAmount, baseValues);

  const results: SplitParticipantResult[] = participants.map((participant, index) => {
    const baseAmount = baseValues[index];
    return {
      key: participant.key,
      name: participant.name,
      baseAmount,
      taxShare: taxShares[index],
      serviceShare: serviceShares[index],
      amount: baseAmount + taxShares[index] + serviceShares[index],
    };
  });

  const zeroParticipants = results.filter((participant) => participant.amount === 0);
  if (zeroParticipants.length > 0 && input.mode === "items" && subtotal > 0) {
    warnings.push(
      `${zeroParticipants.map((participant) => participant.name).join(", ")} tidak ikut menanggung item apa pun.`,
    );
  }

  return {
    mode: input.mode,
    subtotal,
    taxPercent,
    servicePercent,
    taxAmount,
    serviceAmount,
    totalAmount: subtotal + taxAmount + serviceAmount,
    participants: results,
    items,
    warnings: dedupe(warnings),
  };
}

function clampPercent(value: number | undefined): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_PERCENT, Math.max(0, Math.round((value as number) * 100) / 100));
}

function normalizeItems(
  input: SplitInput,
  participants: { key: string; name: string }[],
  warnings: string[],
): SplitItemResult[] {
  const known = new Map(participants.map((participant) => [participant.key, participant.name]));
  const raw = (input.items ?? []).slice(0, MAX_ITEMS);
  if ((input.items ?? []).length > MAX_ITEMS) {
    warnings.push(`Maksimal ${MAX_ITEMS} item per tagihan.`);
  }

  return raw
    .map((item) => {
      const name = item.name.trim();
      const amount = Math.max(0, Math.round(item.amount));
      const keys = dedupe(item.participantKeys.filter((key) => known.has(key)));
      const effectiveKeys = keys.length > 0 ? keys : participants.map((participant) => participant.key);
      if (keys.length === 0 && amount > 0) {
        warnings.push(`Item "${name || "tanpa nama"}" belum dipilih pesertanya, sementara dibagi ke semua.`);
      }
      const shareAmounts = allocate(
        amount,
        effectiveKeys.map(() => 1),
      );
      return {
        name: name || "Item",
        amount,
        shares: effectiveKeys.map((key, index) => ({
          key,
          name: known.get(key) ?? "",
          amount: shareAmounts[index],
        })),
      };
    })
    .filter((item) => item.amount > 0);
}

function dedupe<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}
