import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  visionConfigured: false,
  generate: vi.fn(),
  quotaExceeded: false,
  rateOk: true,
  record: vi.fn(async () => undefined),
}));

vi.mock("@/lib/ai/client", () => ({
  getAiConfig: () => ({
    apiKey: state.visionConfigured ? "test-key" : "",
    baseURL: "https://example.invalid/v1",
    textModel: "",
    visionModel: state.visionConfigured ? "test-vision" : "",
    configured: state.visionConfigured,
    visionConfigured: state.visionConfigured,
  }),
  generateJson: state.generate,
}));

vi.mock("@/lib/ai/usage", () => ({
  isQuotaExceeded: async () => state.quotaExceeded,
  recordAiUsage: state.record,
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: () => ({ ok: state.rateOk, retryAfterMs: 1_000 }),
}));

const { interpretReceipt } = await import("@/lib/ai/receipt");

const IMAGE = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ==";

beforeEach(() => {
  state.visionConfigured = false;
  state.quotaExceeded = false;
  state.rateOk = true;
  state.generate.mockReset();
  state.record.mockClear();
});

describe("interpretReceipt tanpa model vision", () => {
  it("menampilkan pesan ramah dan mengarahkan ke input manual", async () => {
    const outcome = await interpretReceipt("u1", IMAGE);
    expect(outcome).toMatchObject({ ok: false, code: "not_configured" });
    if (outcome.ok) return;
    expect(outcome.message).toContain("belum aktif");
    expect(outcome.message).toContain("manual");
    expect(state.generate).not.toHaveBeenCalled();
  });
});

describe("interpretReceipt validasi gambar", () => {
  it("menolak data URL yang bukan gambar", async () => {
    const outcome = await interpretReceipt("u1", "https://contoh.com/struk.jpg");
    expect(outcome).toMatchObject({ ok: false, code: "invalid_image" });
  });

  it("menolak gambar yang terlalu besar", async () => {
    const huge = `data:image/jpeg;base64,${"A".repeat(1_600_000)}`;
    const outcome = await interpretReceipt("u1", huge);
    expect(outcome).toMatchObject({ ok: false, code: "invalid_image" });
  });
});

describe("interpretReceipt dengan model vision", () => {
  beforeEach(() => {
    state.visionConfigured = true;
  });

  it("mengembalikan total, toko, tanggal, dan item yang ternormalisasi", async () => {
    state.generate.mockResolvedValue({
      ok: true,
      model: "test-vision",
      latencyMs: 900,
      usage: { promptTokens: 700, completionTokens: 90 },
      data: {
        store: "Indomaret",
        date: "2026-11-29",
        total: "Rp 25.500",
        items: [
          { name: "Susu", amount: "12.000" },
          { name: "Roti", amount: 13_500 },
        ],
        confidence: 0.85,
      },
    });

    const outcome = await interpretReceipt("u1", IMAGE);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.receipt).toMatchObject({
      store: "Indomaret",
      date: "2026-11-29",
      total: 25_500,
      confidence: 0.85,
      needsConfirmation: false,
    });
    expect(outcome.receipt.items).toHaveLength(2);
    expect(state.record).toHaveBeenCalledWith(
      expect.objectContaining({ feature: "receipt", ok: true, promptTokens: 700 }),
    );

    const call = state.generate.mock.calls[0][0];
    expect(call.model).toBe("vision");
    expect(call.imageDataUrl).toBe(IMAGE);
    expect(call.maxTokens).toBeLessThanOrEqual(600);
    expect(call.timeoutMs).toBeLessThanOrEqual(20_000);
  });

  it("jatuh ke pesan gagal saat model mengembalikan format buruk", async () => {
    state.generate.mockResolvedValue({
      ok: false,
      reason: "invalid_response",
      message: "Jawaban AI tidak sesuai format. Coba lagi atau isi manual.",
      latencyMs: 300,
    });

    const outcome = await interpretReceipt("u1", IMAGE);
    expect(outcome).toMatchObject({ ok: false, code: "failed" });
    if (outcome.ok) return;
    expect(outcome.message).toContain("manual");
    expect(state.record).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it("menahan permintaan beruntun lewat rate limit", async () => {
    state.rateOk = false;
    const outcome = await interpretReceipt("u1", IMAGE);
    expect(outcome).toMatchObject({ ok: false, code: "rate_limited" });
    expect(state.generate).not.toHaveBeenCalled();
  });

  it("menahan permintaan saat kuota harian habis", async () => {
    state.quotaExceeded = true;
    const outcome = await interpretReceipt("u1", IMAGE);
    expect(outcome).toMatchObject({ ok: false, code: "rate_limited" });
    expect(state.generate).not.toHaveBeenCalled();
  });
});
