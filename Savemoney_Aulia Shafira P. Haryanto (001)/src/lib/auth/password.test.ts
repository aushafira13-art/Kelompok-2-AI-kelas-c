import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword, verifyPasswordDetailed } from "@/lib/auth/password";

describe("hashPassword", () => {
  it("menghasilkan format pbkdf2$iterasi$salt$hash", async () => {
    const hash = await hashPassword("rahasia123");
    const parts = hash.split("$");
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("pbkdf2");
    expect(Number(parts[1])).toBe(100_000);
    expect(parts[2].length).toBeGreaterThan(10);
    expect(parts[3].length).toBeGreaterThan(10);
  });

  it("memakai salt acak, jadi dua hash untuk password sama berbeda", async () => {
    const [a, b] = await Promise.all([hashPassword("rahasia123"), hashPassword("rahasia123")]);
    expect(a).not.toBe(b);
  });
});

describe("verifyPassword", () => {
  it("menerima password benar dan menolak yang salah", async () => {
    const hash = await hashPassword("rahasia123");
    await expect(verifyPassword("rahasia123", hash)).resolves.toBe(true);
    await expect(verifyPassword("rahasia124", hash)).resolves.toBe(false);
  });

  it("menolak hash yang rusak atau kosong tanpa melempar error", async () => {
    await expect(verifyPassword("apa saja", "")).resolves.toBe(false);
    await expect(verifyPassword("apa saja", "pbkdf2$abc$xx$yy")).resolves.toBe(false);
    await expect(verifyPassword("apa saja", "argon2$1$2$3")).resolves.toBe(false);
  });
});

describe("verifyPasswordDetailed", () => {
  it("hash PBKDF2 terbaru tidak perlu di-rehash", async () => {
    const hash = await hashPassword("rahasia123");
    await expect(verifyPasswordDetailed("rahasia123", hash)).resolves.toEqual({
      valid: true,
      needsRehash: false,
    });
  });

  it("hash bcrypt lama tetap valid dan ditandai perlu rehash", async () => {
    const legacy = await bcrypt.hash("rahasia123", 4);
    await expect(verifyPasswordDetailed("rahasia123", legacy)).resolves.toEqual({
      valid: true,
      needsRehash: true,
    });
    await expect(verifyPasswordDetailed("salah", legacy)).resolves.toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it("iterasi berbeda ditandai perlu rehash", async () => {
    // Hash "lama" yang sah: salt acak, digest benar, hanya jumlah iterasinya 50k.
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("rahasia123"),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: 50_000, hash: "SHA-256" },
      key,
      256,
    );
    const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
    const older = `pbkdf2$50000$${b64(salt)}$${b64(new Uint8Array(bits))}`;

    await expect(verifyPasswordDetailed("rahasia123", older)).resolves.toEqual({
      valid: true,
      needsRehash: true,
    });
  });
});
