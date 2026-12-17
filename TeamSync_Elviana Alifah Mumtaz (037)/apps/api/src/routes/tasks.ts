import { Hono } from "hono";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";
import { commentCreateSchema, taskCreateSchema, taskUpdateSchema, uuidSchema } from "../schemas";
import { parseBody, requireMember } from "./helpers";

export const taskRoutes = new Hono<AppEnv>();

const TASK_SELECT =
  "id, project_id, workspace_id, title, description, status, priority, assignee_id, due_date, estimated_hours, position, completed_at, created_at, updated_at, assignee:profiles!tasks_assignee_id_fkey(id, full_name, avatar_url)";

taskRoutes.get("/", async (c) => {
  const workspaceId = c.req.query("workspace_id");
  if (!workspaceId || !uuidSchema.safeParse(workspaceId).success) {
    return fail(c, 400, "invalid_id", "workspace_id is required.");
  }
  const member = await requireMember(c, workspaceId);
  if (!member.ok) return member.response;

  let query = c
    .get("db")
    .from("tasks")
    .select(TASK_SELECT)
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  const projectId = c.req.query("project_id");
  if (projectId) query = query.eq("project_id", projectId);

  const status = c.req.query("status");
  if (status) query = query.eq("status", status);

  const assignee = c.req.query("assignee_id");
  if (assignee) query = query.eq("assignee_id", assignee);

  const search = c.req.query("q")?.trim();
  if (search) query = query.ilike("title", `%${search}%`);

  const { data, error } = await query;
  if (error) return failFromDb(c, error);
  return c.json({ tasks: data ?? [] });
});

taskRoutes.post("/", async (c) => {
  const parsed = await parseBody(c, taskCreateSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  const member = await requireMember(c, input.workspace_id);
  if (!member.ok) return member.response;

  const db = c.get("db");
  const { data: project, error: projectError } = await db
    .from("projects")
    .select("id, workspace_id")
    .eq("id", input.project_id)
    .maybeSingle();
  if (projectError) return failFromDb(c, projectError);
  if (!project || project.workspace_id !== input.workspace_id) {
    return fail(c, 404, "not_found", "Project not found in this workspace.");
  }

  const { data: last } = await db
    .from("tasks")
    .select("position")
    .eq("project_id", input.project_id)
    .eq("status", input.status)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await db
    .from("tasks")
    .insert({
      workspace_id: input.workspace_id,
      project_id: input.project_id,
      title: input.title,
      description: input.description ?? "",
      status: input.status,
      priority: input.priority,
      assignee_id: input.assignee_id ?? null,
      due_date: input.due_date ?? null,
      estimated_hours: input.estimated_hours ?? null,
      position: Number(last?.position ?? 0) + 1000,
      created_by: c.get("user").id,
    })
    .select(TASK_SELECT)
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot add tasks to this workspace.");
  return c.json({ task: data }, 201);
});

taskRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid task id.");

  const parsed = await parseBody(c, taskUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: existing, error: readError } = await db
    .from("tasks")
    .select("id, workspace_id, created_by, assignee_id")
    .eq("id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!existing) return fail(c, 404, "not_found", "Task not found.");

  const member = await requireMember(c, existing.workspace_id);
  if (!member.ok) return member.response;

  const isPrivileged = member.role === "owner" || member.role === "admin";
  const isAuthor = existing.created_by === c.get("user").id;
  const isAssignee = existing.assignee_id === c.get("user").id;

  const fields = Object.keys(parsed.data);
  const onlyProgress = fields.every((field) => field === "status" || field === "position");
  if (!isPrivileged && !isAuthor && !(isAssignee && onlyProgress)) {
    return fail(c, 403, "forbidden", "Only the task owner, its assignee or an admin can edit it.");
  }

  const { data, error } = await db.from("tasks").update(parsed.data).eq("id", id).select(TASK_SELECT).maybeSingle();
  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot edit this task.");
  return c.json({ task: data });
});

taskRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid task id.");

  const db = c.get("db");
  const { data: existing, error: readError } = await db
    .from("tasks")
    .select("id, workspace_id, created_by")
    .eq("id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!existing) return fail(c, 404, "not_found", "Task not found.");

  const member = await requireMember(c, existing.workspace_id);
  if (!member.ok) return member.response;

  const isPrivileged = member.role === "owner" || member.role === "admin";
  if (!isPrivileged && existing.created_by !== c.get("user").id) {
    return fail(c, 403, "forbidden", "Only the task owner or an admin can delete it.");
  }

  const { error } = await db.from("tasks").delete().eq("id", id);
  if (error) return failFromDb(c, error);
  return c.body(null, 204);
});

// --------------------------------------------------------------- comments
taskRoutes.get("/:id/comments", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid task id.");

  const db = c.get("db");
  const { data: task, error: taskError } = await db.from("tasks").select("id, workspace_id").eq("id", id).maybeSingle();
  if (taskError) return failFromDb(c, taskError);
  if (!task) return fail(c, 404, "not_found", "Task not found.");

  const member = await requireMember(c, task.workspace_id);
  if (!member.ok) return member.response;

  const { data, error } = await db
    .from("comments")
    .select("id, task_id, author_id, body, created_at, author:profiles!comments_author_id_fkey(id, full_name, avatar_url)")
    .eq("task_id", id)
    .order("created_at", { ascending: true });
  if (error) return failFromDb(c, error);
  return c.json({ comments: data ?? [] });
});

taskRoutes.post("/:id/comments", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid task id.");

  const parsed = await parseBody(c, commentCreateSchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: task, error: taskError } = await db.from("tasks").select("id, workspace_id").eq("id", id).maybeSingle();
  if (taskError) return failFromDb(c, taskError);
  if (!task) return fail(c, 404, "not_found", "Task not found.");

  const member = await requireMember(c, task.workspace_id);
  if (!member.ok) return member.response;

  const { data, error } = await db
    .from("comments")
    .insert({ task_id: id, workspace_id: task.workspace_id, author_id: c.get("user").id, body: parsed.data.body })
    .select("id, task_id, author_id, body, created_at, author:profiles!comments_author_id_fkey(id, full_name, avatar_url)")
    .maybeSingle();
  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot comment on this task.");
  return c.json({ comment: data }, 201);
});

taskRoutes.delete("/:id/comments/:commentId", async (c) => {
  const id = c.req.param("id");
  const commentId = c.req.param("commentId");
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(commentId).success) {
    return fail(c, 400, "invalid_id", "Invalid identifier.");
  }

  const db = c.get("db");
  const { data: comment, error: readError } = await db
    .from("comments")
    .select("id, workspace_id, author_id")
    .eq("id", commentId)
    .eq("task_id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!comment) return fail(c, 404, "not_found", "Comment not found.");

  const member = await requireMember(c, comment.workspace_id);
  if (!member.ok) return member.response;

  const isPrivileged = member.role === "owner" || member.role === "admin";
  if (!isPrivileged && comment.author_id !== c.get("user").id) {
    return fail(c, 403, "forbidden", "You can only delete your own comments.");
  }

  const { error } = await db.from("comments").delete().eq("id", commentId);
  if (error) return failFromDb(c, error);
  return c.body(null, 204);
});
