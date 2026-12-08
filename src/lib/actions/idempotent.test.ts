import { describe, expect, it } from "vitest";
import {
  planBudgetWrites,
  shouldCreateAllowance,
  shouldUpdateAllowance,
} from "@/lib/actions/idempotent";

describe("planBudgetWrites", () => {
  it("memisahkan anggaran yang diisi dan yang dikosongkan", () => {
    const plan = planBudgetWrites([
      { categoryId: "makan", amount: 300_000 },
      { categoryId: "transport", amount: 0 },
      { categoryId: "jajan", amount: 150_000 },
    ]);

    expect(plan.upserts).toEqual([
      { categoryId: "makan", amount: 300_000 },
      { categoryId: "jajan", amount: 150_000 },
    ]);
    expect(plan.deletes).toEqual(["transport"]);
  });

  it("membulatkan nominal dan mengabaikan nilai negatif", () => {
    const plan = planBudgetWrites([
      { categoryId: "makan", amount: 12_500.7 },
      { categoryId: "jajan", amount: -50_000 },
    ]);

    expect(plan.upserts).toEqual([{ categoryId: "makan", amount: 12_500 }]);
    expect(plan.deletes).toEqual(["jajan"]);
  });

  it("idempoten: masukan sama menghasilkan rencana sama", () => {
    const entries = [
      { categoryId: "makan", amount: 100_000 },
      { categoryId: "transport", amount: 0 },
    ];
    expect(planBudgetWrites(entries)).toEqual(planBudgetWrites(entries));
  });

  it("entri ganda dihitung sekali (yang pertama menang)", () => {
    const plan = planBudgetWrites([
      { categoryId: "makan", amount: 100_000 },
      { categoryId: "makan", amount: 900_000 },
    ]);

    expect(plan.upserts).toEqual([{ categoryId: "makan", amount: 100_000 }]);
    expect(plan.deletes).toEqual([]);
  });

  it("daftar kosong tidak menghasilkan tulisan", () => {
    expect(planBudgetWrites([])).toEqual({ upserts: [], deletes: [] });
  });

  it("nominal tidak valid diperlakukan sebagai hapus, bukan NaN", () => {
    const plan = planBudgetWrites([{ categoryId: "makan", amount: Number.NaN }]);
    expect(plan.upserts).toEqual([]);
    expect(plan.deletes).toEqual(["makan"]);
  });
});

describe("shouldCreateAllowance", () => {
  it("membuat pemasukan hanya bila belum ada dan nominal > 0", () => {
    expect(shouldCreateAllowance(null, 1_500_000)).toBe(true);
    expect(shouldCreateAllowance(null, 0)).toBe(false);
    expect(shouldCreateAllowance("income-1", 1_500_000)).toBe(false);
  });
});

describe("shouldUpdateAllowance", () => {
  it("hanya menulis bila nominal berubah dan > 0", () => {
    expect(shouldUpdateAllowance(1_000_000, 1_500_000)).toBe(true);
    expect(shouldUpdateAllowance(1_500_000, 1_500_000)).toBe(false);
    expect(shouldUpdateAllowance(1_500_000, 0)).toBe(false);
    expect(shouldUpdateAllowance(null, 0)).toBe(false);
  });
});
