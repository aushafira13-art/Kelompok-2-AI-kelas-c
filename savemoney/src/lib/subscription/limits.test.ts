import { describe, expect, it } from "vitest";

import {
  activeProductLimit,
  canActivateProduct,
  FREE_ACTIVE_PRODUCT_LIMIT,
} from "./limits";

describe("batas produk aktif paket Gratis", () => {
  it("Gratis dibatasi 20 produk aktif", () => {
    expect(FREE_ACTIVE_PRODUCT_LIMIT).toBe(20);
    expect(activeProductLimit(false)).toBe(20);
  });

  it("Pro tanpa batas", () => {
    expect(activeProductLimit(true)).toBe(Number.POSITIVE_INFINITY);
    expect(canActivateProduct(true, 10_000)).toBe(true);
  });

  it("Gratis boleh menambah selama produk aktif lain di bawah 20", () => {
    expect(canActivateProduct(false, 0)).toBe(true);
    expect(canActivateProduct(false, 19)).toBe(true);
  });

  it("Gratis ditolak saat sudah 20 produk aktif", () => {
    expect(canActivateProduct(false, 20)).toBe(false);
    expect(canActivateProduct(false, 21)).toBe(false);
  });
});
