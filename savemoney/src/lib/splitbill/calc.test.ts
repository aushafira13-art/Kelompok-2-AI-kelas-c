import { describe, expect, it } from "vitest";
import { allocate, computeSplit, percentOf } from "./calc";

const people = (...keys: string[]) => keys.map((key) => ({ key, name: key.toUpperCase() }));

describe("allocate", () => {
  it("membagi rata dan menjumlah tepat", () => {
    const shares = allocate(1000, [1, 1, 1]);
    expect(shares).toEqual([334, 333, 333]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(1000);
  });

  it("deterministik: sisa diberikan ke urutan peserta lebih dulu", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(10, [1, 1, 1, 1])).toEqual([3, 3, 2, 2]);
  });

  it("membagi proporsional", () => {
    expect(allocate(15000, [100000, 50000])).toEqual([10000, 5000]);
  });

  it("aman untuk total nol dan bobot nol", () => {
    expect(allocate(0, [1, 1])).toEqual([0, 0]);
    expect(allocate(7, [0, 0])).toEqual([4, 3]);
    expect(allocate(5, [])).toEqual([]);
  });
});

describe("percentOf", () => {
  it("membulatkan ke rupiah terdekat dan membatasi persen", () => {
    expect(percentOf(200000, 10)).toBe(20000);
    expect(percentOf(33333, 10)).toBe(3333);
    expect(percentOf(100000, 250)).toBe(100000);
    expect(percentOf(100000, -5)).toBe(0);
  });
});

describe("computeSplit mode rata", () => {
  it("membagi rata plus pajak dan service proporsional", () => {
    const result = computeSplit({
      mode: "equal",
      participants: people("aku", "budi", "citra", "dinda"),
      total: 200000,
      taxPercent: 10,
      servicePercent: 5,
    });

    expect(result.subtotal).toBe(200000);
    expect(result.taxAmount).toBe(20000);
    expect(result.serviceAmount).toBe(10000);
    expect(result.totalAmount).toBe(230000);
    expect(result.participants.reduce((sum, p) => sum + p.amount, 0)).toBe(230000);
    // 200rb / 4 = 50rb; pajak+service 30rb / 4 = 7.500
    expect(result.participants.map((p) => p.amount)).toEqual([57500, 57500, 57500, 57500]);
  });

  it("sisa pembulatan tidak hilang", () => {
    const result = computeSplit({
      mode: "equal",
      participants: people("a", "b", "c"),
      total: 100000,
      taxPercent: 10,
    });

    expect(result.participants.reduce((sum, p) => sum + p.amount, 0)).toBe(110000);
    expect(new Set(result.participants.map((p) => p.amount)).size).toBeLessThanOrEqual(2);
  });

  it("satu peserta menanggung semuanya", () => {
    const result = computeSplit({
      mode: "equal",
      participants: people("aku"),
      total: 45000,
      taxPercent: 10,
      servicePercent: 5,
    });
    expect(result.participants).toHaveLength(1);
    expect(result.participants[0].amount).toBe(51750);
    expect(result.totalAmount).toBe(51750);
  });

  it("total nol memberi peringatan, bukan error", () => {
    const result = computeSplit({ mode: "equal", participants: people("a", "b"), total: 0 });
    expect(result.totalAmount).toBe(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("tanpa peserta mengembalikan hasil kosong dengan peringatan", () => {
    const result = computeSplit({ mode: "equal", participants: [], total: 10000 });
    expect(result.participants).toEqual([]);
    expect(result.warnings[0]).toMatch(/peserta/i);
  });
});

describe("computeSplit mode per item", () => {
  it("item yang dibagi sebagian orang hanya dibebankan ke mereka", () => {
    const result = computeSplit({
      mode: "items",
      participants: people("aku", "budi", "citra"),
      items: [
        { name: "Nasi goreng", amount: 60000, participantKeys: ["aku", "budi", "citra"] },
        { name: "Es teh", amount: 15000, participantKeys: ["budi"] },
      ],
    });

    expect(result.subtotal).toBe(75000);
    const byKey = Object.fromEntries(result.participants.map((p) => [p.key, p]));
    expect(byKey.aku.amount).toBe(20000);
    expect(byKey.citra.amount).toBe(20000);
    expect(byKey.budi.amount).toBe(35000);
    expect(result.participants.reduce((sum, p) => sum + p.amount, 0)).toBe(75000);
  });

  it("item dengan pembulatan tetap seimbang", () => {
    const result = computeSplit({
      mode: "items",
      participants: people("a", "b", "c"),
      items: [{ name: "Kopi", amount: 10000, participantKeys: ["a", "b", "c"] }],
    });
    expect(result.items[0].shares.map((s) => s.amount)).toEqual([3334, 3333, 3333]);
    expect(result.participants.reduce((sum, p) => sum + p.amount, 0)).toBe(10000);
  });

  it("peserta yang tidak ikut item apa pun mendapat nol dan diberi tahu", () => {
    const result = computeSplit({
      mode: "items",
      participants: people("aku", "budi"),
      items: [{ name: "Sate", amount: 30000, participantKeys: ["aku"] }],
      taxPercent: 10,
    });

    const byKey = Object.fromEntries(result.participants.map((p) => [p.key, p]));
    expect(byKey.budi.amount).toBe(0);
    expect(byKey.aku.amount).toBe(33000);
    expect(result.warnings.join(" ")).toMatch(/BUDI/);
  });

  it("item tanpa peserta dibagi ke semua dengan peringatan", () => {
    const result = computeSplit({
      mode: "items",
      participants: people("a", "b"),
      items: [{ name: "Kentang", amount: 20000, participantKeys: [] }],
    });
    expect(result.participants.map((p) => p.amount)).toEqual([10000, 10000]);
    expect(result.warnings.join(" ")).toMatch(/semua/i);
  });

  it("pajak dan service proporsional terhadap bagian masing-masing", () => {
    const result = computeSplit({
      mode: "items",
      participants: people("aku", "budi"),
      items: [
        { name: "Steak", amount: 100000, participantKeys: ["aku"] },
        { name: "Tempe", amount: 50000, participantKeys: ["budi"] },
      ],
      taxPercent: 10,
    });

    const byKey = Object.fromEntries(result.participants.map((p) => [p.key, p]));
    expect(byKey.aku.taxShare).toBe(10000);
    expect(byKey.budi.taxShare).toBe(5000);
    expect(result.totalAmount).toBe(165000);
    expect(result.participants.reduce((sum, p) => sum + p.amount, 0)).toBe(165000);
  });

  it("total hasil selalu sama dengan total tagihan untuk kombinasi acak", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const count = (seed % 5) + 1;
      const participants = people(...Array.from({ length: count }, (_, i) => `p${i}`));
      const items = Array.from({ length: (seed % 4) + 1 }, (_, i) => ({
        name: `item-${i}`,
        amount: 1000 * seed + i * 777,
        participantKeys: participants
          .filter((_, index) => (index + i + seed) % 2 === 0)
          .map((p) => p.key),
      }));
      const result = computeSplit({
        mode: "items",
        participants,
        items,
        taxPercent: seed % 3 === 0 ? 10 : 0,
        servicePercent: seed % 4 === 0 ? 5 : 0,
      });
      expect(result.participants.reduce((sum, p) => sum + p.amount, 0)).toBe(result.totalAmount);
    }
  });
});
