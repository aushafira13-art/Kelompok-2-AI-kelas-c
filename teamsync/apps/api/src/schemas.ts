import { z } from "zod";

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

export const workspaceCreateSchema = z.object({
  name: trimmed(2, 60, "Workspace name"),
  description: z.string().trim().max(280).optional(),
});

export const workspaceUpdateSchema = z
  .object({
    name: trimmed(2, 60, "Workspace name").optional(),
    description: z.string().trim().max(280).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });

export const roleSchema = z.enum(["admin", "member"]);
export const memberUpdateSchema = z.object({ role: roleSchema });

export const inviteCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: roleSchema.default("member"),
});

export const acceptInviteSchema = z.object({ token: z.string().trim().min(16).max(200) });

export const profileUpdateSchema = z
  .object({
    full_name: trimmed(2, 80, "Name").optional(),
    locale: z.enum(["en", "id"]).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    avatar_url: z.string().trim().url().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });

export type WorkspaceCreateInput = z.infer<typeof workspaceCreateSchema>;
export type InviteCreateInput = z.infer<typeof inviteCreateSchema>;

export const uuidSchema = z.string().uuid("Invalid identifier.");
