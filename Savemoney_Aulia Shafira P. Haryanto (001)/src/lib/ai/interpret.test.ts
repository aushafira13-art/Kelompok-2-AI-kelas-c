import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  configured: false,
  generate: vi.fn(),
  rule: null as { categoryId: string; merchantLabel: string } | null,
  quotaExceeded: false,
  rateOk: true,
  record: vi.fn(async () => undefined),
}));

vi.mock("@/lib/ai/client", () => ({
  getAiConfig: () => ({
    apiKey: state.configured ? "test-key" : "",
    baseURL: "https://example.invalid/v1",
    textModel: state.configured ? "test-text" : "",
    visionModel: "",
    configured: state.configured,
    visionConfigured: false,
  }),
  generateJson: state.generate,
}));

vi.mock("@/lib/ai/merchant-rules", () => ({
  findMerchantRule: async () => state.rule,
}));

vi.mock("@/lib/queries/transactions", () => ({
  getCategories: async () => [
    { id: "c-makan", slug: "makan", name: "Makan", icon: "🍜", color: "#f97316" },
    { id: "c-transport", slug: "transport", name: "Transport", icon: "🛵", color: "#0ea5e9" },
  ],
}));

vi.mock("@/lib/ai/usage", () => ({
  isQuotaExceeded: async () => state.quotaExceeded,
  recordAiUsage: state.record,
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: () => ({ ok: state.rateOk, retryAfterMs: 1_000 }),
}));

const { interpretText } = await import("@/lib/ai/interpret");

beforeEach(() => {
  state.configured = false;
  state.rule = null;
  state.quotaExceeded = false;
  state.rateOk = true;
  state.generate.mockReset();
  state.record.mockClear();
});

describe("interpretText tanpa key AI", () => {
  it("memakai fallback kata kunci dan memberi pesan ramah", async () => {
    const outcome = await interpretText("u1", "bakso 15rb");

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.draft).toMatchObject({
      amount: 15_000,
      categoryId: "c-makan",
      merchant: "Bakso",
      origin: "rules",
      needsConfirmation: true,
    });
    expect(outcome.aiUsed).toBe(false);
    expect(outcome.notice).toContain("belum terhubung");
    expect(state.generate).not.toHaveBeenCalled();
    expect(state.record).not.toHaveBeenCalled();
  });

  it("menolak kalimat kosong atau terlalu pendek", async () => {
    const outcome = await interpretText("u1", "a");
    expect(outcome).toMatchObject({ ok: false, code: "invalid_input" });
  });
});

describe("interpretText dengan AI aktif", () => {
  beforeEach(() => {
    state.configured = true;
  });

  it("memakai kategori dan merchant dari AI, nominal tetap dari parser", async () => {
    state.generate.mockResolvedValue({
      ok: true,
      model: "test-text",
      latencyMs: 120,
      usage: { promptTokens: 90, completionTokens: 20 },
      data: {
        categorySlug: "transport",
        merchant: "Gojek",
        note: "ojek ke kampus",
        date: null,
        confidence: 0.9,
      },
    });

    const outcome = await interpretText("u1", "ojek ke kampus 12rb");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.draft).toMatchObject({
      amount: 12_000,
      categoryId: "c-transport",
      merchant: "Gojek",
      origin: "ai",
      needsConfirmation: false,
    });
    expect(outcome.aiUsed).toBe(true);
    expect(outcome.notice).toBeNull();

    expect(state.generate).toHaveBeenCalledTimes(1);
    const call = state.generate.mock.calls[0][0];
    expect(call.maxTokens).toBeLessThanOrEqual(220);
    expect(call.timeoutMs).toBeLessThanOrEqual(8_000);
    expect(call.user).toContain("transport");
    expect(call.user).not.toContain("email");
    expect(state.record).toHaveBeenCalledWith(
      expect.objectContaining({ feature: "interpret", ok: true, promptTokens: 90, completionTokens: 20 }),
    );
  });

  it("meminta konfirmasi saat keyakinan AI rendah", async () => {
    state.generate.mockResolvedValue({
      ok: true,
      model: "test-text",
      latencyMs: 80,
      data: { categorySlug: "makan", merchant: null, note: null, date: null, confidence: 0.3 },
    });

    const outcome = await interpretText("u1", "makan siang 20rb");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.draft.needsConfirmation).toBe(true);
    expect(outcome.notice).toContain("belum yakin");
  });

  it("jatuh ke aturan kata kunci saat AI gagal atau timeout", async () => {
    state.generate.mockResolvedValue({
      ok: false,
      reason: "timeout",
      message: "Layanan AI sedang lambat merespons. Coba lagi sebentar lagi.",
      latencyMs: 8_000,
    });

    const outcome = await interpretText("u1", "kopi 18rb");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.draft.origin).toBe("rules");
    expect(outcome.draft.amount).toBe(18_000);
    expect(outcome.notice).toContain("lambat");
    expect(state.record).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it("menahan permintaan beruntun tanpa memanggil AI", async () => {
    state.configured = true;
    state.rateOk = false;

    const outcome = await interpretText("u1", "bakso 15rb");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.aiUsed).toBe(false);
    expect(outcome.notice).toContain("Terlalu sering");
    expect(state.generate).not.toHaveBeenCalled();
  });

  it("tidak memanggil AI bila kuota harian habis", async () => {
    state.quotaExceeded = true;

    const outcome = await interpretText("u1", "bakso 15rb");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.aiUsed).toBe(false);
    expect(outcome.notice).toContain("Kuota");
    expect(state.generate).not.toHaveBeenCalled();
  });
});

describe("interpretText dengan MerchantRule", () => {
  it("menerapkan aturan merchant sebelum memanggil AI", async () => {
    state.configured = true;
    state.rule = { categoryId: "c-transport", merchantLabel: "Bakso Pak Kumis" };

    const outcome = await interpretText("u1", "bakso pak kumis 15rb");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.draft).toMatchObject({
      categoryId: "c-transport",
      categorySlug: "transport",
      confidence: 0.95,
      needsConfirmation: false,
      origin: "merchant-rule",
    });
    expect(outcome.aiUsed).toBe(false);
    expect(state.generate).not.toHaveBeenCalled();
  });
});
