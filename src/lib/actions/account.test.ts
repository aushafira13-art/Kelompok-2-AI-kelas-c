import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string; email: string; name: string } | null,
  cleared: 0,
}));

vi.mock("@/lib/db", async () => {
  const { paymentPrisma } = await import("@/test/payment-db");
  return { prisma: paymentPrisma };
});
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const error = new Error(`NEXT_REDIRECT;replace;${url};307;`) as Error & { digest?: string };
    error.digest = error.message;
    throw error;
  },
}));
vi.mock("@/lib/auth/current-user", () => ({
  requireUser: async () => {
    if (!state.user) {
      const error = new Error("NEXT_REDIRECT;replace;/login;307;") as Error & { digest?: string };
      error.digest = error.message;
      throw error;
    }
    return state.user;
  },
}));
vi.mock("@/lib/auth/session", () => ({
  clearSessionCookie: async () => {
    state.cleared += 1;
  },
}));

import { deleteAccountAction } from "./account";
import { hashPassword } from "@/lib/auth/password";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

async function captureDigest(fn: () => Promise<unknown>): Promise<string> {
  let caught: unknown;
  try {
    await fn();
  } catch (error) {
    caught = error;
  }
  const digest = (caught as { digest?: string } | undefined)?.digest;
  if (!digest) throw caught ?? new Error("Aksi tidak melempar redirect.");
  return digest;
}

let counter = 0;
async function seedUser() {
  counter += 1;
  return paymentPrisma.user.create({
    data: {
      email: `hapus-${counter}@contoh.com`,
      name: `Hapus ${counter}`,
      passwordHash: await hashPassword("rahasia123"),
    },
  });
}

beforeEach(() => {
  state.user = null;
  state.cleared = 0;
  process.env.ADMIN_EMAILS = "";
});

afterAll(async () => {
  await cleanupPaymentDb();
});

describe("deleteAccountAction", () => {
  it("menolak pengguna yang belum masuk", async () => {
    const digest = await captureDigest(() =>
      deleteAccountAction(null, form({ password: "rahasia123", confirm: "HAPUS" })),
    );
    expect(digest).toContain("/login");
  });

  it("menolak konfirmasi yang salah tanpa menghapus akun", async () => {
    const user = await seedUser();
    state.user = user;
    const result = await deleteAccountAction(
      null,
      form({ password: "rahasia123", confirm: "hapus aja" }),
    );
    expect(result?.error).toBeTruthy();
    expect(await paymentPrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    expect(state.cleared).toBe(0);
  });

  it("menolak kata sandi yang salah tanpa menghapus akun", async () => {
    const user = await seedUser();
    state.user = user;
    const result = await deleteAccountAction(
      null,
      form({ password: "salah-total", confirm: "HAPUS" }),
    );
    expect(result?.error).toContain("Kata sandi salah");
    expect(await paymentPrisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    expect(state.cleared).toBe(0);
  });

  it("menghapus akun, membersihkan sesi, lalu ke beranda", async () => {
    const user = await seedUser();
    state.user = user;
    const digest = await captureDigest(() =>
      deleteAccountAction(null, form({ password: "rahasia123", confirm: "hapus" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/;307;");
    expect(await paymentPrisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(state.cleared).toBe(1);
  });

  it("aman bila akun sudah terhapus sebelumnya: sesi dibersihkan, ke beranda", async () => {
    const user = await seedUser();
    state.user = user;
    await paymentPrisma.user.delete({ where: { id: user.id } });
    const digest = await captureDigest(() =>
      deleteAccountAction(null, form({ password: "rahasia123", confirm: "HAPUS" })),
    );
    expect(digest).toBe("NEXT_REDIRECT;replace;/;307;");
    expect(state.cleared).toBe(1);
  });
});
