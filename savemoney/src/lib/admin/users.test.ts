import { afterAll, describe, expect, it } from "vitest";

import {
  ADMIN_USER_SELECT,
  ADMIN_USERS_PAGE_SIZE,
  clampPage,
  listUsersForAdmin,
  normalizeUserSearch,
  userSearchWhere,
} from "./users";
import { cleanupPaymentDb, paymentPrisma } from "@/test/payment-db";

afterAll(async () => {
  await cleanupPaymentDb();
});

describe("normalizeUserSearch & userSearchWhere", () => {
  it("merapikan spasi dan memotong 80 karakter", () => {
    expect(normalizeUserSearch("  budi  ")).toBe("budi");
    expect(normalizeUserSearch(null)).toBe("");
    expect(normalizeUserSearch("a".repeat(120))).toHaveLength(80);
  });

  it("query kosong tidak memfilter apa pun", () => {
    expect(userSearchWhere("   ")).toEqual({});
  });

  it("mencari di email atau nama", () => {
    expect(userSearchWhere("sari")).toEqual({
      OR: [{ email: { contains: "sari" } }, { name: { contains: "sari" } }],
    });
  });
});

describe("clampPage", () => {
  it("halaman aneh/kosong jadi 1", () => {
    expect(clampPage(null, 3)).toBe(1);
    expect(clampPage("0", 3)).toBe(1);
    expect(clampPage("abc", 3)).toBe(1);
    expect(clampPage("-2", 3)).toBe(1);
  });

  it("halaman di atas batas dipotong ke halaman terakhir", () => {
    expect(clampPage("9", 3)).toBe(3);
    expect(clampPage("2", 3)).toBe(2);
    expect(clampPage("5", 0)).toBe(1);
  });
});

describe("ADMIN_USER_SELECT", () => {
  it("hanya memilih kolom identitas, bukan data keuangan", () => {
    expect(Object.keys(ADMIN_USER_SELECT).sort()).toEqual([
      "createdAt",
      "email",
      "id",
      "mode",
      "name",
    ]);
  });
});

describe("listUsersForAdmin", () => {
  it("mencari berdasarkan email dan nama", async () => {
    await paymentPrisma.user.createMany({
      data: [
        {
          email: "sari.warung@contoh.com",
          name: "Sari Warung",
          passwordHash: "x",
          mode: "pedagang",
        },
        {
          email: "andi.kampus@contoh.com",
          name: "Andi Kampus",
          passwordHash: "x",
          mode: "mahasiswa",
        },
      ],
    });

    const byEmail = await listUsersForAdmin(paymentPrisma, { query: "sari.warung" });
    expect(byEmail.rows).toHaveLength(1);
    expect(byEmail.rows[0].name).toBe("Sari Warung");

    const byName = await listUsersForAdmin(paymentPrisma, { query: "Andi" });
    expect(byName.rows.map((row) => row.email)).toEqual(["andi.kampus@contoh.com"]);

    const none = await listUsersForAdmin(paymentPrisma, { query: "tidak-ada-xyz" });
    expect(none.rows).toHaveLength(0);
    expect(none.total).toBe(0);
    expect(none.page).toBe(1);
  });

  it("membagi halaman 20 baris dan menandai Pro yang masih aktif", async () => {
    const prefix = "halaman.uji";
    const users = Array.from({ length: ADMIN_USERS_PAGE_SIZE + 3 }, (_, index) => ({
      email: `${prefix}.${String(index).padStart(2, "0")}@contoh.com`,
      name: `Pengguna Halaman ${index}`,
      passwordHash: "x",
    }));
    await paymentPrisma.user.createMany({ data: users });

    const proUser = await paymentPrisma.user.findUniqueOrThrow({
      where: { email: `${prefix}.00@contoh.com` },
    });
    const plan = await paymentPrisma.plan.findUniqueOrThrow({ where: { code: "pro-bulanan" } });
    const now = new Date();
    await paymentPrisma.subscription.create({
      data: {
        userId: proUser.id,
        planId: plan.id,
        status: "ACTIVE",
        startsAt: now,
        endsAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
      },
    });

    const page1 = await listUsersForAdmin(paymentPrisma, { query: prefix, page: "1", now });
    expect(page1.total).toBe(ADMIN_USERS_PAGE_SIZE + 3);
    expect(page1.pageCount).toBe(2);
    expect(page1.rows).toHaveLength(ADMIN_USERS_PAGE_SIZE);

    const page2 = await listUsersForAdmin(paymentPrisma, { query: prefix, page: "2", now });
    expect(page2.rows).toHaveLength(3);
    expect(page2.page).toBe(2);

    const all = [...page1.rows, ...page2.rows];
    const proRow = all.find((row) => row.id === proUser.id);
    expect(proRow?.pro).toBe(true);
    expect(proRow?.proEndsAt).toBeInstanceOf(Date);
    expect(all.filter((row) => row.pro)).toHaveLength(1);

    // Baris admin tidak memuat kolom keuangan/rahasia apa pun.
    for (const row of all) {
      expect(Object.keys(row).sort()).toEqual([
        "createdAt",
        "email",
        "id",
        "mode",
        "name",
        "pro",
        "proEndsAt",
      ]);
    }
  });
});
