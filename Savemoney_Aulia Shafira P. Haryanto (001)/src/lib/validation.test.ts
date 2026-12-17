import { describe, expect, it } from "vitest";
import { categorySchema, transactionInputSchema } from "./validation";

const base = {
  amount: "15000",
  categoryId: "",
  date: "2026-11-30",
  merchant: "Bakso Pak Kumis",
  note: "",
  type: "personal",
  source: "manual",
  rawInput: "bakso 15rb",
};

describe("transactionInputSchema", () => {
  it("menerima input form yang wajar dan merapikan nilai kosong", () => {
    const parsed = transactionInputSchema.parse(base);
    expect(parsed).toMatchObject({
      amount: 15_000,
      categoryId: null,
      merchant: "Bakso Pak Kumis",
      note: null,
      type: "personal",
      source: "manual",
    });
  });

  it("menerima nominal bertitik ribuan", () => {
    expect(transactionInputSchema.parse({ ...base, amount: "1.250.000" }).amount).toBe(1_250_000);
  });

  it("menolak nominal nol atau negatif", () => {
    expect(transactionInputSchema.safeParse({ ...base, amount: "0" }).success).toBe(false);
    expect(transactionInputSchema.safeParse({ ...base, amount: "-500" }).success).toBe(false);
  });

  it("menolak nominal bukan angka", () => {
    expect(transactionInputSchema.safeParse({ ...base, amount: "bakso" }).success).toBe(false);
  });

  it("menolak tanggal yang tidak ada", () => {
    expect(transactionInputSchema.safeParse({ ...base, date: "2026-02-30" }).success).toBe(false);
    expect(transactionInputSchema.safeParse({ ...base, date: "30-11-2026" }).success).toBe(false);
  });

  it("menolak tipe di luar pribadi/usaha", () => {
    expect(transactionInputSchema.safeParse({ ...base, type: "kantor" }).success).toBe(false);
  });

  it("menolak catatan yang terlalu panjang", () => {
    expect(
      transactionInputSchema.safeParse({ ...base, note: "x".repeat(201) }).success,
    ).toBe(false);
  });
});

describe("categorySchema", () => {
  it("menerima kategori baru", () => {
    const parsed = categorySchema.parse({
      name: "Jajan",
      icon: "🍰",
      color: "#f97316",
    });
    expect(parsed.name).toBe("Jajan");
  });

  it("menolak nama kosong dan warna bukan hex", () => {
    expect(categorySchema.safeParse({ name: " ", icon: "🍰", color: "#f97316" }).success).toBe(false);
    expect(categorySchema.safeParse({ name: "Jajan", icon: "🍰", color: "merah" }).success).toBe(false);
  });
});
