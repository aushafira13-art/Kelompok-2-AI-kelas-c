import { describe, expect, it } from "vitest";
import { suggestCategorySlug } from "./category-rules";

describe("suggestCategorySlug", () => {
  it.each([
    ["bakso 15rb", "makan"],
    ["kopi kenangan", "makan"],
    ["ojek ke kampus", "transport"],
    ["parkir motor", "transport"],
    ["print tugas", "kuliah"],
    ["indomaret", "belanja"],
    ["apotek beli vitamin", "kesehatan"],
    ["stok jualan", "usaha"],
    ["patungan kado", "sosial"],
    ["bioskop nonton", "hiburan"],
    ["cicilan kos", "kos"],
  ])("menebak %s sebagai %s", (text, slug) => {
    expect(suggestCategorySlug(text)).toBe(slug);
  });

  it("mengembalikan null bila tidak ada kata kunci yang cocok", () => {
    expect(suggestCategorySlug("sesuatu yang tidak jelas")).toBeNull();
  });

  it("tidak mencocokkan potongan kata di tengah kata lain", () => {
    expect(suggestCategorySlug("beli kosmetik")).toBeNull();
  });

  it("tidak peduli huruf besar/kecil", () => {
    expect(suggestCategorySlug("BAKSO MALAM")).toBe("makan");
  });

  it("mengembalikan null untuk teks kosong", () => {
    expect(suggestCategorySlug("")).toBeNull();
  });
});
