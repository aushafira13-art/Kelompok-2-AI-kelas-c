import { describe, expect, it } from "vitest";
import { paymentStatus, remainingAmount, statusLabel, summarizeDebts } from "./status";
import { daysSince, reminderStage, buildReminderMessage } from "./reminders";
import {
  buildBillText,
  buildParticipantBillText,
  normalizeWhatsApp,
  parsePaymentInfo,
  paymentInfoLines,
  telegramShareLink,
  whatsappLink,
} from "./share";

describe("status pembayaran", () => {
  it("menentukan belum, sebagian, lunas", () => {
    expect(paymentStatus(50000, 0)).toBe("unpaid");
    expect(paymentStatus(50000, 20000)).toBe("partial");
    expect(paymentStatus(50000, 50000)).toBe("paid");
    expect(paymentStatus(50000, 70000)).toBe("paid");
    expect(statusLabel("partial")).toBe("Sebagian");
  });

  it("sisa tidak pernah negatif", () => {
    expect(remainingAmount(50000, 20000)).toBe(30000);
    expect(remainingAmount(50000, 60000)).toBe(0);
  });

  it("meringkas utang dan piutang bersih", () => {
    const summary = summarizeDebts([
      { direction: "owed_to_me", amount: 100000, paidAmount: 40000 },
      { direction: "owed_to_me", amount: 50000, paidAmount: 50000 },
      { direction: "i_owe", amount: 30000, paidAmount: 0 },
    ]);
    expect(summary.owedToMe).toBe(60000);
    expect(summary.iOwe).toBe(30000);
    expect(summary.net).toBe(30000);
    expect(summary.openCount).toBe(2);
    expect(summary.settledCount).toBe(1);
  });
});

describe("pengingat", () => {
  const base = new Date("2026-12-01T10:00:00+07:00");

  it("menghitung umur dalam hari kalender WIB", () => {
    expect(daysSince(base, new Date("2026-12-01T23:30:00+07:00"))).toBe(0);
    expect(daysSince(base, new Date("2026-12-02T00:10:00+07:00"))).toBe(1);
    expect(daysSince(base, new Date("2026-12-08T09:00:00+07:00"))).toBe(7);
  });

  it("H+3 dan H+7 menandai perlu diingatkan", () => {
    const h2 = reminderStage({ createdAt: base, now: new Date("2026-12-03T12:00:00+07:00"), amount: 50000, paidAmount: 0 });
    expect(h2.needsReminder).toBe(false);

    const h3 = reminderStage({ createdAt: base, now: new Date("2026-12-04T12:00:00+07:00"), amount: 50000, paidAmount: 0 });
    expect(h3.stage).toBe("h3");
    expect(h3.needsReminder).toBe(true);

    const h7 = reminderStage({ createdAt: base, now: new Date("2026-12-08T12:00:00+07:00"), amount: 50000, paidAmount: 0 });
    expect(h7.stage).toBe("h7");
  });

  it("yang sudah lunas tidak diingatkan", () => {
    const result = reminderStage({ createdAt: base, now: new Date("2026-12-20T12:00:00+07:00"), amount: 50000, paidAmount: 50000 });
    expect(result.needsReminder).toBe(false);
  });

  it("tiga nada pesan berbeda dan memuat nominal sisa", () => {
    const common = {
      name: "Budi",
      title: "Makan di Sate Pak Kumis",
      dateLabel: "1 Desember 2026",
      amount: 75000,
      paidAmount: 25000,
      hostName: "Aku",
    };
    const halus = buildReminderMessage({ ...common, tone: "halus" });
    const tegas = buildReminderMessage({ ...common, tone: "tegas" });
    const terakhir = buildReminderMessage({ ...common, tone: "terakhir" });

    expect(halus).toContain("Budi");
    expect(halus).toContain("Rp 50.000");
    expect(tegas).toContain("tindak lanjut");
    expect(terakhir).toContain("terakhir");
    expect(new Set([halus, tegas, terakhir]).size).toBe(3);
  });
});

describe("bagikan tagihan", () => {
  it("menormalisasi nomor WhatsApp Indonesia", () => {
    expect(normalizeWhatsApp("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsApp("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsApp("81234567890")).toBe("6281234567890");
    expect(normalizeWhatsApp("12345")).toBeNull();
    expect(normalizeWhatsApp(null)).toBeNull();
  });

  it("membuat tautan wa.me dan Telegram", () => {
    const link = whatsappLink("081234567890", "Halo & terima kasih");
    expect(link).toBe("https://wa.me/6281234567890?text=Halo%20%26%20terima%20kasih");
    expect(whatsappLink("", "x")).toBeNull();
    expect(telegramShareLink("Halo dunia", "https://savemoney.id")).toContain("t.me/share/url");
    expect(telegramShareLink("Halo dunia")).toContain("text=Halo%20dunia");
  });

  it("membaca info pembayaran yang rusak tanpa melempar error", () => {
    expect(parsePaymentInfo("bukan json").bankName).toBeNull();
    const info = parsePaymentInfo(
      JSON.stringify({ bankName: "BCA", accountNumber: "123", accountHolder: "Aull" }),
    );
    expect(paymentInfoLines(info)).toEqual(["BCA 123 a.n. Aull"]);
  });

  it("ringkasan tagihan memuat total, peserta, dan rekening", () => {
    const text = buildBillText({
      title: "Makan bareng",
      dateLabel: "4 Desember 2026",
      hostName: "Aull",
      total: 230000,
      participants: [
        { name: "Budi", amount: 57500 },
        { name: "Citra", amount: 57500 },
      ],
      paymentInfo: {
        bankName: "BCA",
        accountNumber: "1234567890",
        accountHolder: "Aull",
        ewalletName: null,
        ewalletNumber: null,
      },
    });

    expect(text).toContain("Rp 230.000");
    expect(text).toContain("Budi: Rp 57.500");
    expect(text).toContain("BCA 1234567890 a.n. Aull");
  });

  it("pesan per peserta menyebut nominal bagiannya", () => {
    const text = buildParticipantBillText({
      name: "Budi",
      title: "Makan bareng",
      dateLabel: "4 Desember 2026",
      amount: 57500,
      hostName: "Aull",
    });
    expect(text).toContain("Hai Budi!");
    expect(text).toContain("Rp 57.500");
  });
});
