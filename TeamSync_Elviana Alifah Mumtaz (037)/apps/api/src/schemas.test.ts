import { describe, expect, it } from "vitest";
import {
  acceptInviteSchema,
  inviteCreateSchema,
  meetingCreateSchema,
  meetingUpdateSchema,
  taskCreateSchema,
  taskUpdateSchema,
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

  it("defaults new tasks to todo/medium and rejects bad statuses", () => {
    const base = {
      workspace_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      project_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      title: "Draft usability script",
    };
    const parsed = taskCreateSchema.parse(base);
    expect(parsed.status).toBe("todo");
    expect(parsed.priority).toBe("medium");
    expect(taskCreateSchema.safeParse({ ...base, status: "blocked" }).success).toBe(false);
    expect(taskCreateSchema.safeParse({ ...base, due_date: "12/12/2026" }).success).toBe(false);
  });

  it("refuses empty task patches", () => {
    expect(taskUpdateSchema.safeParse({}).success).toBe(false);
    expect(taskUpdateSchema.safeParse({ status: "review" }).success).toBe(true);
  });

  it("rejects meetings that end before they start", () => {
    const base = {
      workspace_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      title: "Sprint sync",
      starts_at: "2026-12-05T09:00:00+07:00",
      ends_at: "2026-12-05T08:00:00+07:00",
    };
    expect(meetingCreateSchema.safeParse(base).success).toBe(false);
    expect(meetingCreateSchema.safeParse({ ...base, ends_at: "2026-12-05T10:00:00+07:00" }).success).toBe(true);
    expect(meetingUpdateSchema.safeParse({}).success).toBe(false);
  });
});
