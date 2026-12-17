import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string; email: string; name: string } | null,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const error = new Error(`NEXT_REDIRECT;replace;${url};307;`) as Error & { digest?: string };
    error.digest = error.message;
    throw error;
  },
  notFound: () => {
    const error = new Error("NEXT_HTTP_ERROR_FALLBACK;404") as Error & { digest?: string };
    error.digest = error.message;
    throw error;
  },
}));

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: async () => state.user,
}));

import { isAdminUser, requireAdminAction, requireAdminPage } from "./admin";

const originalAdmins = process.env.ADMIN_EMAILS;

afterEach(() => {
  state.user = null;
  if (originalAdmins === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = originalAdmins;
});

describe("isAdminUser", () => {
  it("mencocokkan email tanpa beda huruf besar/kecil dan spasi", () => {
    process.env.ADMIN_EMAILS = " Admin@Contoh.com , dua@contoh.com ";
    expect(isAdminUser({ email: "admin@contoh.com" })).toBe(true);
    expect(isAdminUser({ email: "ADMIN@CONTOH.COM" })).toBe(true);
    expect(isAdminUser({ email: "dua@contoh.com" })).toBe(true);
  });

  it("menolak non-admin, null, dan saat ADMIN_EMAILS kosong", () => {
    process.env.ADMIN_EMAILS = "admin@contoh.com";
    expect(isAdminUser({ email: "biasa@contoh.com" })).toBe(false);
    expect(isAdminUser(null)).toBe(false);
    delete process.env.ADMIN_EMAILS;
    expect(isAdminUser({ email: "admin@contoh.com" })).toBe(false);
  });
});

describe("requireAdminPage", () => {
  it("belum masuk diarahkan ke /login", async () => {
    process.env.ADMIN_EMAILS = "admin@contoh.com";
    state.user = null;
    await expect(requireAdminPage()).rejects.toThrow("NEXT_REDIRECT;replace;/login;307;");
  });

  it("non-admin mendapat 404", async () => {
    process.env.ADMIN_EMAILS = "admin@contoh.com";
    state.user = { id: "u1", email: "biasa@contoh.com", name: "Biasa" };
    await expect(requireAdminPage()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("admin lolos dan mengembalikan pengguna", async () => {
    process.env.ADMIN_EMAILS = "admin@contoh.com";
    state.user = { id: "u2", email: "admin@contoh.com", name: "Admin" };
    await expect(requireAdminPage()).resolves.toMatchObject({ email: "admin@contoh.com" });
  });
});

describe("requireAdminAction", () => {
  it("menolak non-admin dengan 404 (bukan hanya UI)", async () => {
    process.env.ADMIN_EMAILS = "admin@contoh.com";
    state.user = { id: "u1", email: "biasa@contoh.com", name: "Biasa" };
    await expect(requireAdminAction()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("menolak pengguna yang belum masuk", async () => {
    process.env.ADMIN_EMAILS = "admin@contoh.com";
    state.user = null;
    await expect(requireAdminAction()).rejects.toThrow("NEXT_REDIRECT;replace;/login;307;");
  });
});
