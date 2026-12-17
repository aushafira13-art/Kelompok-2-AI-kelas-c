import { describe, expect, it } from "vitest";
import {
  buildFilterQuery,
  buildTransactionWhere,
  hasActiveFilters,
  parseTransactionFilters,
  TRANSACTION_PAGE_SIZE,
} from "./filters";

describe("parseTransactionFilters", () => {
  it("memakai nilai default untuk input kosong", () => {
    expect(parseTransactionFilters({})).toEqual({
      q: "",
      categoryId: null,
      type: "all",
      from: null,
      to: null,
      page: 1,
    });
  });

  it("memangkas spasi dan membatasi panjang kata kunci", () => {
    const filters = parseTransactionFilters({ q: `  ${"a".repeat(80)}  ` });
    expect(filters.q).toBe("a".repeat(60));
  });

  it("menolak tipe tidak dikenal", () => {
    expect(parseTransactionFilters({ type: "kantor" }).type).toBe("all");
  });

  it("menerima tipe pribadi dan usaha", () => {
    expect(parseTransactionFilters({ type: "personal" }).type).toBe("personal");
    expect(parseTransactionFilters({ type: "business" }).type).toBe("business");
  });

  it("menolak category id dengan karakter aneh", () => {
    expect(parseTransactionFilters({ category: "abc def; drop" }).categoryId).toBeNull();
    expect(parseTransactionFilters({ category: "clx123abc" }).categoryId).toBe("clx123abc");
  });

  it("menolak tanggal yang tidak ada di kalender", () => {
    expect(parseTransactionFilters({ from: "2026-02-30" }).from).toBeNull();
    expect(parseTransactionFilters({ to: "2026-11-31" }).to).toBeNull();
  });

  it("menukar rentang tanggal yang terbalik", () => {
    const filters = parseTransactionFilters({ from: "2026-11-30", to: "2026-11-01" });
    expect(filters.from).toBe("2026-11-01");
    expect(filters.to).toBe("2026-11-30");
  });

  it("memaksa halaman minimal 1 dan bilangan bulat", () => {
    expect(parseTransactionFilters({ page: "0" }).page).toBe(1);
    expect(parseTransactionFilters({ page: "-3" }).page).toBe(1);
    expect(parseTransactionFilters({ page: "2.5" }).page).toBe(1);
    expect(parseTransactionFilters({ page: "3" }).page).toBe(3);
  });

  it("mengambil nilai pertama bila parameter ganda", () => {
    expect(parseTransactionFilters({ type: ["business", "personal"] }).type).toBe("business");
  });
});

describe("hasActiveFilters", () => {
  it("false untuk filter default", () => {
    expect(hasActiveFilters(parseTransactionFilters({}))).toBe(false);
  });

  it("true bila salah satu filter diisi", () => {
    expect(hasActiveFilters(parseTransactionFilters({ q: "kopi" }))).toBe(true);
    expect(hasActiveFilters(parseTransactionFilters({ type: "business" }))).toBe(true);
  });
});

describe("buildTransactionWhere", () => {
  it("selalu membatasi ke pemilik data", () => {
    const where = buildTransactionWhere("user_1", parseTransactionFilters({}));
    expect(where.userId).toBe("user_1");
    expect(where.type).toBeUndefined();
    expect(where.date).toBeUndefined();
  });

  it("menerjemahkan filter tipe dan kategori", () => {
    const where = buildTransactionWhere(
      "user_1",
      parseTransactionFilters({ type: "business", category: "cat_9" }),
    );
    expect(where.type).toBe("business");
    expect(where.categoryId).toBe("cat_9");
  });

  it("mencari di merchant dan catatan", () => {
    const where = buildTransactionWhere("user_1", parseTransactionFilters({ q: "kopi" }));
    expect(where.OR).toEqual([
      { merchant: { contains: "kopi" } },
      { note: { contains: "kopi" } },
    ]);
  });

  it("memakai batas hari WIB untuk rentang tanggal", () => {
    const where = buildTransactionWhere(
      "user_1",
      parseTransactionFilters({ from: "2026-11-01", to: "2026-11-30" }),
    );
    expect(where.date?.gte?.toISOString()).toBe("2026-10-31T17:00:00.000Z");
    expect(where.date?.lte?.toISOString()).toBe("2026-11-30T16:59:59.999Z");
  });
});

describe("buildFilterQuery", () => {
  it("mengosongkan parameter default", () => {
    expect(buildFilterQuery(parseTransactionFilters({}))).toBe("");
  });

  it("mempertahankan filter dan bisa menimpa halaman", () => {
    const filters = parseTransactionFilters({ q: "kopi", type: "business", page: "2" });
    const query = buildFilterQuery(filters, { page: 3 });
    expect(query).toContain("q=kopi");
    expect(query).toContain("type=business");
    expect(query).toContain("page=3");
    expect(query).not.toContain("page=2");
  });

  it("tidak menuliskan halaman 1", () => {
    const filters = parseTransactionFilters({ page: "1" });
    expect(buildFilterQuery(filters, { page: 1 })).toBe("");
  });
});

describe("konstanta", () => {
  it("ukuran halaman masuk akal", () => {
    expect(TRANSACTION_PAGE_SIZE).toBeGreaterThanOrEqual(10);
    expect(TRANSACTION_PAGE_SIZE).toBeLessThanOrEqual(50);
  });
});
