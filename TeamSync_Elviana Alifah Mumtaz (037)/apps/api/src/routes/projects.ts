import { Hono } from "hono";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";
import { projectCreateSchema, projectMembersSchema, projectUpdateSchema, uuidSchema } from "../schemas";
import { parseBody, requireMember } from "./helpers";

export const projectRoutes = new Hono<AppEnv>();

projectRoutes.get("/", async (c) => {
  const workspaceId = c.req.query("workspace_id");
  if (!workspaceId || !uuidSchema.safeParse(workspaceId).success) {
    return fail(c, 400, "invalid_id", "workspace_id is required.");
  }
  const member = await requireMember(c, workspaceId);
  if (!member.ok) return member.response;

  const db = c.get("db");
  const includeArchived = c.req.query("archived") === "true";
  let query = db
    .from("projects")
    .select("id, workspace_id, name, description, status, deadline, archived_at, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });
  if (!includeArchived) query = query.is("archived_at", null);

  const [{ data: projects, error }, { data: tasks, error: tasksError }] = await Promise.all([
    query,
    db.from("tasks").select("id, project_id, status").eq("workspace_id", workspaceId),
  ]);
  if (error) return failFromDb(c, error);
  if (tasksError) return failFromDb(c, tasksError);

  const counts = new Map<string, { total: number; done: number }>();
  for (const task of tasks ?? []) {
    const entry = counts.get(task.project_id) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (task.status === "done") entry.done += 1;
    counts.set(task.project_id, entry);
  }

  return c.json({
    projects: (projects ?? []).map((project) => {
      const count = counts.get(project.id) ?? { total: 0, done: 0 };
      return {
        ...project,
        task_count: count.total,
        done_count: count.done,
        progress: count.total === 0 ? 0 : Math.round((count.done / count.total) * 100),
      };
    }),
  });
});

projectRoutes.post("/", async (c) => {
  const parsed = await parseBody(c, projectCreateSchema);
  if (!parsed.ok) return parsed.response;

  const member = await requireMember(c, parsed.data.workspace_id, ["owner", "admin", "member"]);
  if (!member.ok) return member.response;

  const { data, error } = await c
    .get("db")
    .from("projects")
    .insert({
      workspace_id: parsed.data.workspace_id,
      name: parsed.data.name,
      description: parsed.data.description ?? "",
      status: parsed.data.status,
      deadline: parsed.data.deadline ?? null,
      created_by: c.get("user").id,
    })
    .select("id, workspace_id, name, description, status, deadline, archived_at, created_at")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot create projects in this workspace.");
  return c.json({ project: { ...data, task_count: 0, done_count: 0, progress: 0 } }, 201);
});

projectRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid project id.");

  const parsed = await parseBody(c, projectUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: existing, error: readError } = await db
    .from("projects")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!existing) return fail(c, 404, "not_found", "Project not found.");

  const member = await requireMember(c, existing.workspace_id, ["owner", "admin", "member"]);
  if (!member.ok) return member.response;

  const { archived, ...fields } = parsed.data;
  const patch: Record<string, unknown> = { ...fields };
  if (archived !== undefined) {
    patch.archived_at = archived ? new Date().toISOString() : null;
    patch.status = archived ? "archived" : "active";
  }

  const { data, error } = await db.from("projects").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot edit this project.");
  return c.json({ project: data });
});

projectRoutes.get("/:id/members", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid project id.");

  const db = c.get("db");
  const { data: project, error: projectError } = await db
    .from("projects")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (projectError) return failFromDb(c, projectError);
  if (!project) return fail(c, 404, "not_found", "Project not found.");

  const member = await requireMember(c, project.workspace_id);
  if (!member.ok) return member.response;

  const { data, error } = await db
    .from("project_members")
    .select("user_id, created_at, profile:profiles!project_members_user_id_fkey(id, full_name, avatar_url)")
    .eq("project_id", id);
  if (error) return failFromDb(c, error);
  return c.json({ members: data ?? [] });
});

projectRoutes.put("/:id/members", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid project id.");

  const parsed = await parseBody(c, projectMembersSchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: project, error: projectError } = await db
    .from("projects")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (projectError) return failFromDb(c, projectError);
  if (!project) return fail(c, 404, "not_found", "Project not found.");

  const member = await requireMember(c, project.workspace_id, ["owner", "admin"]);
  if (!member.ok) return member.response;

  const { data: workspaceMembers, error: membersError } = await db
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", project.workspace_id);
  if (membersError) return failFromDb(c, membersError);
  const allowed = new Set((workspaceMembers ?? []).map((row) => row.user_id));
  const invalid = parsed.data.user_ids.filter((userId) => !allowed.has(userId));
  if (invalid.length > 0) {
    return fail(c, 422, "invalid_member", "Everyone on a project must belong to the workspace.", { invalid });
  }

  const { error: clearError } = await db.from("project_members").delete().eq("project_id", id);
  if (clearError) return failFromDb(c, clearError);

  if (parsed.data.user_ids.length > 0) {
    const { error: insertError } = await db.from("project_members").insert(
      parsed.data.user_ids.map((userId) => ({
        project_id: id,
        user_id: userId,
        workspace_id: project.workspace_id,
        added_by: c.get("user").id,
      })),
    );
    if (insertError) return failFromDb(c, insertError);
  }

  return c.json({ user_ids: parsed.data.user_ids });
});

projectRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid project id.");

  const db = c.get("db");
  const { data: existing, error: readError } = await db
    .from("projects")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!existing) return fail(c, 404, "not_found", "Project not found.");

  const member = await requireMember(c, existing.workspace_id, ["owner", "admin"]);
  if (!member.ok) return member.response;

  const { error } = await db.from("projects").delete().eq("id", id);
  if (error) return failFromDb(c, error);
  return c.body(null, 204);
});
