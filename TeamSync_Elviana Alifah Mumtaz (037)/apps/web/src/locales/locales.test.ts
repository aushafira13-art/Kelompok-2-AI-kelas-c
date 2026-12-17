import { describe, expect, it } from "vitest";
import en from "./en.json";
import id from "./id.json";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => flattenKeys(item, `${prefix}[${index}]`));
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      flattenKeys(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

describe("locale files", () => {
  it("expose exactly the same keys in English and Indonesian", () => {
    const enKeys = flattenKeys(en).sort();
    const idKeys = flattenKeys(id).sort();
    expect(idKeys).toEqual(enKeys);
  });

  it("do not leave empty strings", () => {
    const values = [...flattenKeys(en), ...flattenKeys(id)];
    expect(values.every((key) => key.length > 0)).toBe(true);
  });
});
