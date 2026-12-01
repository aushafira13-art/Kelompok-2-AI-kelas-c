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

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format.")
  .nullable()
  .optional();

const isoDateTime = z.string().datetime({ offset: true, message: "Use an ISO date-time." });

// ---------------------------------------------------------------- projects
export const projectStatusSchema = z.enum(["planning", "active", "on_hold", "completed", "archived"]);

export const projectCreateSchema = z.object({
  workspace_id: uuidSchema,
  name: trimmed(2, 120, "Project name"),
  description: z.string().trim().max(2000).optional(),
  status: projectStatusSchema.default("planning"),
  deadline: isoDate,
});

export const projectUpdateSchema = z
  .object({
    name: trimmed(2, 120, "Project name").optional(),
    description: z.string().trim().max(2000).optional(),
    status: projectStatusSchema.optional(),
    deadline: isoDate,
    archived: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });

export const projectMembersSchema = z.object({
  user_ids: z.array(z.uuid()).max(100),
});

// ------------------------------------------------------------------- tasks
export const taskStatusSchema = z.enum(["todo", "in_progress", "review", "done"]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);

export const taskCreateSchema = z.object({
  workspace_id: uuidSchema,
  project_id: uuidSchema,
  title: trimmed(2, 160, "Task title"),
  description: z.string().trim().max(4000).optional(),
  status: taskStatusSchema.default("todo"),
  priority: taskPrioritySchema.default("medium"),
  assignee_id: uuidSchema.nullable().optional(),
  due_date: isoDate,
  estimated_hours: z.number().min(0).max(999).nullable().optional(),
});

export const taskUpdateSchema = z
  .object({
    title: trimmed(2, 160, "Task title").optional(),
    description: z.string().trim().max(4000).optional(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    assignee_id: uuidSchema.nullable().optional(),
    due_date: isoDate,
    estimated_hours: z.number().min(0).max(999).nullable().optional(),
    position: z.number().min(0).max(1_000_000).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });

export const commentCreateSchema = z.object({
  body: trimmed(1, 4000, "Comment"),
});

// ---------------------------------------------------------------- meetings
export const meetingCreateSchema = z
  .object({
    workspace_id: uuidSchema,
    project_id: uuidSchema.nullable().optional(),
    title: trimmed(2, 120, "Meeting title"),
    description: z.string().trim().max(2000).optional(),
    starts_at: isoDateTime,
    ends_at: isoDateTime,
    location: z.string().trim().max(160).optional(),
  })
  .refine((value) => new Date(value.ends_at) > new Date(value.starts_at), {
    message: "The meeting must end after it starts.",
    path: ["ends_at"],
  });

export const meetingUpdateSchema = z
  .object({
    title: trimmed(2, 120, "Meeting title").optional(),
    description: z.string().trim().max(2000).optional(),
    starts_at: isoDateTime.optional(),
    ends_at: isoDateTime.optional(),
    location: z.string().trim().max(160).optional(),
    status: z.enum(["proposed", "confirmed", "cancelled"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });

export const availabilitySchema = z.object({
  slots: z
    .array(
      z.object({
        slot: isoDateTime,
        available: z.boolean(),
      }),
    )
    .max(200),
});

