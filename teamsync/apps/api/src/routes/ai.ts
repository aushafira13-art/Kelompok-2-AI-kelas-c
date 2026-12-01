import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { aiConfig, generateJson } from "../lib/ai";
import { fail, failFromDb } from "../lib/http";
import { uuidSchema } from "../schemas";
import { parseBody, requireMember } from "./helpers";

export const aiRoutes = new Hono<AppEnv>();

const taskSuggestionSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        description: z.string().trim().max(1200).default(""),
        priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
        due_date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .default(null),
        estimated_hours: z.number().min(0).max(80).nullable().default(null),
      }),
    )
    .min(1)
    .max(12),
});

const workloadSchema = z.object({
  summary: z.string().trim().min(1).max(1200),
  imbalances: z
    .array(
      z.object({
        member: z.string().trim().max(120),
        note: z.string().trim().max(400),
      }),
    )
    .max(10)
    .default([]),
  suggestions: z
    .array(
      z.object({
        task_id: z.uuid(),
        suggested_assignee_id: z.uuid(),
        reason: z.string().trim().max(300),
      }),
    )
    .max(12)
    .default([]),
});

const summarySchema = z.object({
  summary: z.string().trim().min(1).max(1600),
  bottlenecks: z.array(z.string().trim().max(400)).max(8).default([]),
  recommendations: z.array(z.string().trim().max(400)).max(8).default([]),
});

const aiGate = async (c: Context<AppEnv>, workspaceId: string) => {
  const member = await requireMember(c, workspaceId);
  if (!member.ok) return { ok: false as const, response: member.response };

  const { data: plan, error } = await c.get("db").rpc("workspace_plan", { ws: workspaceId });
  if (error) return { ok: false as const, response: failFromDb(c, error) };
  if (plan !== "pro" && plan !== "organization") {
    return {
      ok: false as const,
      response: fail(c, 402, "plan_required", "AI features are available on the Pro and Organization plans.", {
        plan,
      }),
    };
  }
  return { ok: true as const, plan: plan as string };
};

function aiUnavailable(c: Context<AppEnv>) {
  return fail(c, 503, "ai_not_configured", "AI is not configured on this server. Set AI_API_KEY and AI_PROVIDER.");
}

aiRoutes.post("/tasks", async (c) => {
  const parsed = await parseBody(
    c,
    z.object({
      workspace_id: uuidSchema,
      project_id: uuidSchema,
      prompt: z.string().trim().min(10).max(2000),
      count: z.number().int().min(1).max(10).default(5),
    }),
  );
  if (!parsed.ok) return parsed.response;

  const gate = await aiGate(c, parsed.data.workspace_id);
  if (!gate.ok) return gate.response;
  if (!aiConfig(c.env)) return aiUnavailable(c);

  const db = c.get("db");
  const [{ data: project, error: projectError }, { data: existing, error: tasksError }] = await Promise.all([
    db.from("projects").select("id, name, description, deadline").eq("id", parsed.data.project_id).maybeSingle(),
    db.from("tasks").select("title").eq("project_id", parsed.data.project_id).limit(30),
  ]);
  if (projectError) return failFromDb(c, projectError);
  if (tasksError) return failFromDb(c, tasksError);
  if (!project) return fail(c, 404, "not_found", "Project not found.");

  const result = await generateJson(c.env, {
    system:
      "You are a project planning assistant for student teams. Reply with JSON only, shaped exactly as {\"tasks\":[{\"title\":string,\"description\":string,\"priority\":\"low\"|\"medium\"|\"high\"|\"urgent\",\"due_date\":\"YYYY-MM-DD\"|null,\"estimated_hours\":number|null}]}. Write in the same language as the user's brief. Keep titles under 80 characters and descriptions to 1-2 sentences.",
    prompt: [
      `Project: ${project.name}`,
      project.description ? `Project description: ${project.description}` : "",
      project.deadline ? `Project deadline: ${project.deadline}` : "",
      existing && existing.length > 0
        ? `Existing tasks (do not duplicate): ${existing.map((task) => task.title).join("; ")}`
        : "There are no tasks yet.",
      `Create ${parsed.data.count} actionable tasks from this brief: ${parsed.data.prompt}`,
    ]
      .filter(Boolean)
      .join("\n"),
    schema: taskSuggestionSchema,
  });

  if (!result.ok) return fail(c, 502, "ai_failed", result.message);
  return c.json({ tasks: result.data.tasks });
});

aiRoutes.post("/workload", async (c) => {
  const parsed = await parseBody(c, z.object({ workspace_id: uuidSchema }));
  if (!parsed.ok) return parsed.response;

  const gate = await aiGate(c, parsed.data.workspace_id);
  if (!gate.ok) return gate.response;
  if (!aiConfig(c.env)) return aiUnavailable(c);

  const db = c.get("db");
  const [{ data: members, error: membersError }, { data: tasks, error: tasksError }] = await Promise.all([
    db
      .from("workspace_members")
      .select("user_id, role, profile:profiles!workspace_members_user_id_fkey(full_name)")
      .eq("workspace_id", parsed.data.workspace_id),
    db
      .from("tasks")
      .select("id, title, status, priority, assignee_id, estimated_hours, due_date")
      .eq("workspace_id", parsed.data.workspace_id)
      .neq("status", "done")
      .limit(100),
  ]);
  if (membersError) return failFromDb(c, membersError);
  if (tasksError) return failFromDb(c, tasksError);
  if (!members || members.length === 0) return fail(c, 404, "not_found", "No members to analyse.");

  const roster = members.map((member) => {
    const profile = Array.isArray(member.profile) ? member.profile[0] : member.profile;
    return {
      id: member.user_id,
      name: profile?.full_name ?? member.user_id.slice(0, 8),
      role: member.role,
    };
  });

  const result = await generateJson(c.env, {
    system:
      "You are a workload balancing assistant. Reply with JSON only: {\"summary\":string,\"imbalances\":[{\"member\":string,\"note\":string}],\"suggestions\":[{\"task_id\":uuid,\"suggested_assignee_id\":uuid,\"reason\":string}]}. Only use ids from the provided roster and task list. Suggest at most 8 moves. Write in the same language as the member names/data context (default English).",
    prompt: [
      "Roster (id, name, role):",
      ...roster.map((member) => `- ${member.id} | ${member.name} | ${member.role}`),
      "",
      "Open tasks (id, title, status, priority, assignee_id, estimated_hours, due_date):",
      ...(tasks ?? []).map(
        (task) =>
          `- ${task.id} | ${task.title} | ${task.status} | ${task.priority} | ${task.assignee_id ?? "unassigned"} | ${task.estimated_hours ?? "?"}h | ${task.due_date ?? "no deadline"}`,
      ),
      "",
      "Analyse the distribution of open work and propose concrete reassignments.",
    ].join("\n"),
    schema: workloadSchema,
  });

  if (!result.ok) return fail(c, 502, "ai_failed", result.message);

  const memberIds = new Set(roster.map((member) => member.id));
  const taskIds = new Set((tasks ?? []).map((task) => task.id));
  const suggestions = result.data.suggestions.filter(
    (suggestion) => memberIds.has(suggestion.suggested_assignee_id) && taskIds.has(suggestion.task_id),
  );

  return c.json({ ...result.data, suggestions });
});

aiRoutes.post("/summary", async (c) => {
  const parsed = await parseBody(
    c,
    z.object({ workspace_id: uuidSchema, project_id: uuidSchema.optional() }),
  );
  if (!parsed.ok) return parsed.response;

  const gate = await aiGate(c, parsed.data.workspace_id);
  if (!gate.ok) return gate.response;
  if (!aiConfig(c.env)) return aiUnavailable(c);

  const db = c.get("db");
  let projectQuery = db
    .from("projects")
    .select("id, name, status, deadline")
    .eq("workspace_id", parsed.data.workspace_id);
  if (parsed.data.project_id) projectQuery = projectQuery.eq("id", parsed.data.project_id);
  const { data: projects, error: projectsError } = await projectQuery.limit(20);
  if (projectsError) return failFromDb(c, projectsError);
  if (!projects || projects.length === 0) return fail(c, 404, "not_found", "No projects to summarise.");

  let taskQuery = db
    .from("tasks")
    .select("id, title, status, priority, due_date, assignee_id")
    .eq("workspace_id", parsed.data.workspace_id)
    .limit(120);
  if (parsed.data.project_id) taskQuery = taskQuery.eq("project_id", parsed.data.project_id);
  const { data: tasks, error: tasksError } = await taskQuery;
  if (tasksError) return failFromDb(c, tasksError);

  const today = new Date().toISOString().slice(0, 10);
  const overdue = (tasks ?? []).filter(
    (task) => task.due_date && task.due_date < today && task.status !== "done",
  );

  const result = await generateJson(c.env, {
    system:
      "You are a project health assistant. Reply with JSON only: {\"summary\":string,\"bottlenecks\":[string],\"recommendations\":[string]}. Be concrete and reference task titles. Maximum 5 bottlenecks and 5 recommendations. Keep the summary under 120 words. Write in the same language as the project data (default English).",
    prompt: [
      `Today: ${today}`,
      "Projects:",
      ...projects.map((project) => `- ${project.name} | ${project.status} | deadline ${project.deadline ?? "none"}`),
      "",
      "Tasks:",
      ...(tasks ?? []).map(
        (task) => `- ${task.title} | ${task.status} | ${task.priority} | due ${task.due_date ?? "none"}`,
      ),
      "",
      overdue.length > 0
        ? `Overdue tasks: ${overdue.map((task) => task.title).join("; ")}`
        : "No overdue tasks.",
      "",
      "Summarise progress, flag bottlenecks, and give actionable next steps.",
    ].join("\n"),
    schema: summarySchema,
  });

  if (!result.ok) return fail(c, 502, "ai_failed", result.message);
  return c.json({ ...result.data, overdue_task_ids: overdue.map((task) => task.id) });
});
