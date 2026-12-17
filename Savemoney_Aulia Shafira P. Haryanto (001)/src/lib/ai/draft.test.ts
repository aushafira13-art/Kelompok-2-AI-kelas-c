import { describe, expect, it } from "vitest";
import {
  aiDraftSchema,
  buildRuleDraft,
  draftFromAi,
  guessMerchant,
  normalizeMerchantKey,
  receiptAiSchema,
  receiptFromAi,
  receiptItemsToNote,
} from "@/lib/ai/draft";

const CATEGORIES = [
  { id: "c-makan", slug: "makan", name: "Makan", icon: "🍜", color: "#f97316", isArchived: false, sortOrder: 1 },
  { id: "c-transport", slug: "transport", name: "Transport", icon: "🛵", color: "#0ea5e9", isArchived: false, sortOrder: 2 },
  { id: "c-kos", slug: "kos", name: "Kos", icon: "🏠", color: "#a855f7", isArchived: false, sortOrder: 3 },
];

describe("guessMerchant", () => {
  it("mengambil nama tempat tanpa nominal dan kata pengantar", () => {
    expect(guessMerchant("bakso 15rb")).toBe("Bakso");
    expect(guessMerchant("tadi beli kopi dua puluh ribu")).toBe("Kopi");
    expect(guessMerchant("ojek ke kampus 12k")).toBe("Ojek Kampus");
  });

  it("mengembalikan null bila tidak ada nama yang tersisa", () => {
    expect(guessMerchant("20.000")).toBeNull();
    expect(guessMerchant("beli 15rb")).toBeNull();
    expect(guessMerchant("")).toBeNull();
  });
});

describe("normalizeMerchantKey", () => {
  it("menyeragamkan huruf, tanda baca, dan spasi", () => {
    expect(normalizeMerchantKey("Bakso Pak Kumis!")).toBe("bakso pak kumis");
    expect(normalizeMerchantKey("  KOPI   KENANGAN ")).toBe("kopi kenangan");
    expect(normalizeMerchantKey("Warung-Pak/Adi")).toBe("warung pak adi");
  });

  it("menolak kunci yang tidak layak jadi aturan", () => {
    expect(normalizeMerchantKey(null)).toBeNull();
    expect(normalizeMerchantKey("a")).toBeNull();
    expect(normalizeMerchantKey("12345")).toBeNull();
  });
});

describe("buildRuleDraft", () => {
  it("memakai parser nominal dan aturan kata kunci", () => {
    const draft = buildRuleDraft("bakso 15rb", CATEGORIES, "2026-11-30");
    expect(draft).toMatchObject({
      amount: 15_000,
      categorySlug: "makan",
      categoryId: "c-makan",
      merchant: "Bakso",
      date: "2026-11-30",
      origin: "rules",
      needsConfirmation: true,
    });
    expect(draft.confidence).toBeLessThan(0.6);
  });

  it("tetap mengembalikan nominal walau kategori tidak dikenali", () => {
    const draft = buildRuleDraft("sesuatu 20.000", CATEGORIES, "2026-11-30");
    expect(draft.amount).toBe(20_000);
    expect(draft.categoryId).toBeNull();
    expect(draft.origin).toBe("none");
    expect(draft.needsConfirmation).toBe(true);
  });
});

describe("aiDraftSchema", () => {
  it("menerima keluaran AI yang sehat dan membuang kunci asing", () => {
    const parsed = aiDraftSchema.parse({
      categorySlug: "transport",
      merchant: "Gojek",
      note: "ojek ke kampus",
      date: "2026-11-29",
      confidence: 0.88,
      amount: 999_999,
    });
    expect(parsed).toEqual({
      categorySlug: "transport",
      merchant: "Gojek",
      note: "ojek ke kampus",
      date: "2026-11-29",
      confidence: 0.88,
    });
  });

  it("menolak keluaran AI yang buruk", () => {
    expect(aiDraftSchema.safeParse({ categorySlug: 42, confidence: 0.9 }).success).toBe(false);
    expect(aiDraftSchema.safeParse({ categorySlug: "makan" }).success).toBe(false);
    expect(aiDraftSchema.safeParse({ categorySlug: "makan", confidence: 1.5 }).success).toBe(false);
    expect(aiDraftSchema.safeParse("bukan objek").success).toBe(false);
    expect(aiDraftSchema.safeParse(null).success).toBe(false);
  });

  it("menerima field opsional kosong sebagai null", () => {
    const parsed = aiDraftSchema.parse({ confidence: 0.4 });
    expect(parsed.categorySlug).toBeNull();
    expect(parsed.merchant).toBeNull();
  });
});

describe("draftFromAi", () => {
  it("mengabaikan nominal dari AI dan memakai hasil parser kode", () => {
    const draft = draftFromAi(
      { categorySlug: "makan", merchant: "Bakso Pak Kumis", note: null, date: null, confidence: 0.9 },
      "bakso 15rb",
      CATEGORIES,
      "2026-11-30",
    );
    expect(draft.amount).toBe(15_000);
    expect(draft.categoryId).toBe("c-makan");
    expect(draft.date).toBe("2026-11-30");
    expect(draft.origin).toBe("ai");
    expect(draft.needsConfirmation).toBe(false);
  });

  it("jatuh ke aturan kata kunci bila slug AI tidak dikenal", () => {
    const draft = draftFromAi(
      { categorySlug: "kopi", merchant: null, note: null, date: null, confidence: 0.95 },
      "kopi kenangan 18rb",
      CATEGORIES,
      "2026-11-30",
    );
    expect(draft.categoryId).toBe("c-makan");
    expect(draft.confidence).toBeLessThanOrEqual(0.5);
    expect(draft.needsConfirmation).toBe(true);
  });

  it("menandai perlu konfirmasi saat keyakinan rendah", () => {
    const draft = draftFromAi(
      { categorySlug: "transport", merchant: "Ojek", note: null, date: null, confidence: 0.35 },
      "ojek 12rb",
      CATEGORIES,
      "2026-11-30",
    );
    expect(draft.needsConfirmation).toBe(true);
  });

  it("mengabaikan tanggal tidak valid dari AI", () => {
    const draft = draftFromAi(
      { categorySlug: "kos", merchant: null, note: null, date: "2026-02-30", confidence: 0.9 },
      "kos bulan ini 800rb",
      CATEGORIES,
      "2026-11-30",
    );
    expect(draft.date).toBe("2026-11-30");
  });
});

describe("receiptAiSchema", () => {
  it("menormalkan total dan harga item berbentuk teks", () => {
    const parsed = receiptAiSchema.parse({
      store: "Indomaret",
      date: "2026-11-29",
      total: "Rp 25.500",
      items: [
        { name: "Susu", amount: "12.000" },
        { name: "Roti", amount: 13_500 },
      ],
      confidence: 0.82,
    });
    expect(parsed.total).toBe(25_500);
    expect(parsed.items).toEqual([
      { name: "Susu", amount: 12_000 },
      { name: "Roti", amount: 13_500 },
    ]);
  });

  it("menolak struk tanpa keyakinan atau item rusak", () => {
    expect(receiptAiSchema.safeParse({ total: 10_000 }).success).toBe(false);
    expect(receiptAiSchema.safeParse({ confidence: 0.9, items: [{ amount: 5000 }] }).success).toBe(false);
    expect(receiptAiSchema.safeParse({ confidence: 2, total: 1000 }).success).toBe(false);
  });
});

describe("receiptFromAi", () => {
  it("menandai perlu konfirmasi bila total tidak terbaca", () => {
    const receipt = receiptFromAi(
      { store: null, date: null, total: null, items: [], confidence: 0.9 },
      "2026-11-30",
    );
    expect(receipt.date).toBe("2026-11-30");
    expect(receipt.needsConfirmation).toBe(true);
  });

  it("menggabungkan nama item jadi catatan pendek", () => {
    const note = receiptItemsToNote([
      { name: "Susu", amount: 12_000 },
      { name: "Roti", amount: 13_500 },
    ]);
    expect(note).toBe("Susu, Roti");
  });
});
