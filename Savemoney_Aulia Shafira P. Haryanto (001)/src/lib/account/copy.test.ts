import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("teks tampilan yang akurat", () => {
  it("kartu Keamanan & privasi menjelaskan PBKDF2, sesi, dan akses admin", () => {
    const settings = read("src/app/(app)/pengaturan/page.tsx");
    expect(settings).toContain("PBKDF2-HMAC-SHA256");
    expect(settings).toContain("otomatis");
    expect(settings).toContain("httpOnly");
    expect(settings).toContain("30 hari");
    expect(settings).toContain("SameSite Lax");
    expect(settings).toContain("secure");
    expect(settings).toContain("Admin tidak bisa melihat transaksi");
    expect(settings).not.toMatch(/hash bcrypt, bukan/);
    expect(settings).not.toContain("Fase 7");
    expect(settings).not.toContain("(segera)");
  });

  it("bagian Data kamu menautkan ekspor dan form hapus akun", () => {
    const settings = read("src/app/(app)/pengaturan/page.tsx");
    expect(settings).toContain("Data kamu");
    expect(settings).toContain('href="/api/akun/ekspor"');
    expect(settings).toContain("DeleteAccountForm");
    const form = read("src/components/settings/delete-account-form.tsx");
    expect(form).toContain("deleteAccountAction");
    expect(form).toContain("HAPUS");
  });

  it("halaman privasi tidak menyebut fitur yang tidak ada atau bcrypt sebagai format sekarang", () => {
    const privasi = read("src/app/privasi/page.tsx");
    expect(privasi).not.toContain("bcrypt)");
    expect(privasi).not.toContain("chatbot");
    expect(privasi).not.toContain("tawaran investasi");
    expect(privasi).not.toContain("tahap akhir pengembangan");
    expect(privasi).toContain("PBKDF2-HMAC-SHA256");
    expect(privasi).toContain("Data kamu");
  });

  it("landing dan beranda tidak menjanjikan chatbot atau cek investasi", () => {
    const landing = read("src/app/page.tsx");
    expect(landing).not.toContain("Cek tawaran investasi");
    expect(landing).toContain("Data tetap milikmu");
    const dashboard = read("src/app/(app)/dashboard/page.tsx");
    expect(dashboard).not.toContain("chatbot");
    expect(dashboard).not.toContain("Cek status layanan");
  });
});
