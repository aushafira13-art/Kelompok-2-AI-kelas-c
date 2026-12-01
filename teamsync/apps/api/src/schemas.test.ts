import { describe, expect, it } from "vitest";
import {
  acceptInviteSchema,
  inviteCreateSchema,
  memberUpdateSchema,
  profileUpdateSchema,
  workspaceCreateSchema,
  workspaceUpdateSchema,
} from "./schemas";

describe("request schemas", () => {
  it("accepts a normal workspace and trims it", () => {
    const parsed = workspaceCreateSchema.parse({ name: "  Tim Riset  " });
    expect(parsed.name).toBe("Tim Riset");
  });

  it("rejects a one-character workspace name", () => {
    expect(workspaceCreateSchema.safeParse({ name: "A" }).success).toBe(false);
  });

  it("rejects an empty update", () => {
    expect(workspaceUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("normalises invitation emails to lowercase", () => {
    const parsed = inviteCreateSchema.parse({ email: "  Ayu@Campus.AC.ID " });
    expect(parsed.email).toBe("ayu@campus.ac.id");
    expect(parsed.role).toBe("member");
  });

  it("never lets an invitation grant ownership", () => {
    expect(inviteCreateSchema.safeParse({ email: "a@b.co", role: "owner" }).success).toBe(false);
    expect(memberUpdateSchema.safeParse({ role: "owner" }).success).toBe(false);
  });

  it("rejects unknown locales and short names", () => {
    expect(profileUpdateSchema.safeParse({ locale: "fr" }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ full_name: "A" }).success).toBe(false);
  });

  it("requires a reasonably long invitation token", () => {
    expect(acceptInviteSchema.safeParse({ token: "short" }).success).toBe(false);
    expect(acceptInviteSchema.safeParse({ token: "a".repeat(64) }).success).toBe(true);
  });
});
