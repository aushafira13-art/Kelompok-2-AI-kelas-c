import { describe, expect, it } from "vitest";
import { createLoginSchema, createRegisterSchema } from "@/lib/validation";

const t = (key: string) => key;

describe("login schema", () => {
  it("rejects an invalid email", () => {
    const result = createLoginSchema(t).safeParse({ email: "not-an-email", password: "password123" });
    expect(result.success).toBe(false);
  });

  it("rejects a short password", () => {
    const result = createLoginSchema(t).safeParse({ email: "ayu@campus.ac.id", password: "short" });
    expect(result.success).toBe(false);
  });

  it("accepts valid credentials", () => {
    const result = createLoginSchema(t).safeParse({ email: "ayu@campus.ac.id", password: "password123" });
    expect(result.success).toBe(true);
  });
});

describe("register schema", () => {
  it("requires matching passwords", () => {
    const result = createRegisterSchema(t).safeParse({
      name: "Ayu Pratama",
      email: "ayu@campus.ac.id",
      password: "password123",
      confirmPassword: "password124",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["confirmPassword"]);
    }
  });

  it("accepts a complete registration", () => {
    const result = createRegisterSchema(t).safeParse({
      name: "Ayu Pratama",
      email: "ayu@campus.ac.id",
      password: "password123",
      confirmPassword: "password123",
    });
    expect(result.success).toBe(true);
  });
});
