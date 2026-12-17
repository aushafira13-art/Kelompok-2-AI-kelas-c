import { describe, expect, it } from "vitest";
import { isAdminEmail, normalizeEmail, parseAdminEmails } from "./config";

describe("payments/config: ADMIN_EMAILS", () => {
  it("memecah daftar dipisah koma, trim, huruf kecil, buang kosong & duplikat", () => {
    expect(parseAdminEmails(" Admin@Contoh.com , admin@contoh.com,,  LAIN@contoh.com ")).toEqual([
      "admin@contoh.com",
      "lain@contoh.com",
    ]);
  });

  it("daftar kosong/tidak diisi menghasilkan array kosong", () => {
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails(null)).toEqual([]);
    expect(parseAdminEmails("")).toEqual([]);
    expect(parseAdminEmails(" , , ")).toEqual([]);
  });

  it("isAdminEmail tanpa membedakan huruf besar/kecil dan aman untuk nilai kosong", () => {
    const admins = parseAdminEmails("Admin@Contoh.com");
    expect(isAdminEmail("ADMIN@contoh.COM", admins)).toBe(true);
    expect(isAdminEmail(" admin@contoh.com ", admins)).toBe(true);
    expect(isAdminEmail("bukan@contoh.com", admins)).toBe(false);
    expect(isAdminEmail("", admins)).toBe(false);
    expect(isAdminEmail(null, admins)).toBe(false);
    expect(isAdminEmail("admin@contoh.com", [])).toBe(false);
  });

  it("normalizeEmail hanya trim + lowercase", () => {
    expect(normalizeEmail("  Budi@Contoh.COM ")).toBe("budi@contoh.com");
  });
});
