import { Hono } from "hono";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";
import { randomToken, sha256Hex } from "../lib/tokens";
import {
  acceptInviteSchema,
  inviteCreateSchema,
  memberUpdateSchema,
  uuidSchema,
  workspaceCreateSchema,
  workspaceUpdateSchema,
} from "../schemas";
import { parseBody } from "./helpers";

export const workspaceRoutes = new Hono<AppEnv>();

workspaceRoutes.get("/", async (c) => {
  const db = c.get("db");
  const { data, error } = await db
    .from("workspace_members")
    .select("role, workspace:workspaces(id, name, slug, description, plan, owner_id, created_at)")
    .order("created_at", { ascending: true });

  if (error) return failFromDb(c, error);
  const workspaces = (data ?? []).map((row) => ({
    ...(row.workspace as unknown as Record<string, unknown>),
    role: row.role,
  }));
  return c.json({ workspaces });
});

workspaceRoutes.post("/", async (c) => {
  const parsed = await parseBody(c, workspaceCreateSchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: id, error } = await db.rpc("create_workspace", { ws_name: parsed.data.name });
  if (error) return failFromDb(c, error);

  if (parsed.data.description) {
    const { error: descriptionError } = await db
      .from("workspaces")
      .update({ description: parsed.data.description })
      .eq("id", id as string);
    if (descriptionError) return failFromDb(c, descriptionError);
  }

  const { data, error: readError } = await db
    .from("workspaces")
    .select("id, name, slug, description, plan, owner_id, created_at")
    .eq("id", id as string)
    .single();
  if (readError) return failFromDb(c, readError);
  return c.json({ workspace: { ...data, role: "owner" } }, 201);
});

workspaceRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const db = c.get("db");
  const [{ data: workspace, error }, { data: members, error: membersError }] = await Promise.all([
    db.from("workspaces").select("*").eq("id", id).maybeSingle(),
    db
      .from("workspace_members")
      .select("user_id, role, created_at, profile:profiles(id, full_name, avatar_url, locale)")
      .eq("workspace_id", id)
      .order("created_at", { ascending: true }),
  ]);

  if (error) return failFromDb(c, error);
  if (membersError) return failFromDb(c, membersError);
  if (!workspace) return fail(c, 404, "not_found", "Workspace not found.");

  return c.json({ workspace, members: members ?? [] });
});

workspaceRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const parsed = await parseBody(c, workspaceUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const { data, error } = await c
    .get("db")
    .from("workspaces")
    .update(parsed.data)
    .eq("id", id)
    .select("id, name, slug, description, plan, owner_id, created_at")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Workspace not found or you cannot edit it.");
  return c.json({ workspace: data });
});

workspaceRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const { data, error } = await c
    .get("db")
    .from("workspaces")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Workspace not found or you are not the owner.");
  return c.body(null, 204);
});

workspaceRoutes.get("/:id/metrics", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const { data, error } = await c.get("db").rpc("workspace_metrics", { ws: id });
  if (error) return failFromDb(c, error);
  return c.json({ metrics: data });
});

// ------------------------------------------------------------------ members
workspaceRoutes.patch("/:id/members/:userId", async (c) => {
  const id = c.req.param("id");
  const userId = c.req.param("userId");
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(userId).success) {
    return fail(c, 400, "invalid_id", "Invalid identifier.");
  }

  const parsed = await parseBody(c, memberUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const { data, error } = await c
    .get("db")
    .from("workspace_members")
    .update({ role: parsed.data.role })
    .eq("workspace_id", id)
    .eq("user_id", userId)
    .select("user_id, role")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Member not found or only the owner can change roles.");
  return c.json({ member: data });
});

workspaceRoutes.delete("/:id/members/:userId", async (c) => {
  const id = c.req.param("id");
  const userId = c.req.param("userId");
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(userId).success) {
    return fail(c, 400, "invalid_id", "Invalid identifier.");
  }

  const { data, error } = await c
    .get("db")
    .from("workspace_members")
    .delete()
    .eq("workspace_id", id)
    .eq("user_id", userId)
    .select("user_id")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Member not found or you cannot remove them.");
  return c.body(null, 204);
});

// -------------------------------------------------------------- invitations
workspaceRoutes.get("/:id/invitations", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const { data, error } = await c
    .get("db")
    .from("invitations")
    .select("id, email, role, status, expires_at, created_at")
    .eq("workspace_id", id)
    .order("created_at", { ascending: false });

  if (error) return failFromDb(c, error);
  return c.json({ invitations: data ?? [] });
});

workspaceRoutes.post("/:id/invitations", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid workspace id.");

  const parsed = await parseBody(c, inviteCreateSchema);
  if (!parsed.ok) return parsed.response;

  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await c
    .get("db")
    .from("invitations")
    .insert({
      workspace_id: id,
      email: parsed.data.email,
      role: parsed.data.role,
      token_hash: tokenHash,
      invited_by: c.get("user").id,
      expires_at: expiresAt,
    })
    .select("id, email, role, status, expires_at, created_at")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "Only workspace admins can invite people.");

  return c.json(
    {
      invitation: data,
      // Shown once. Only the hash is stored.
      inviteUrl: `${c.env.APP_ORIGIN}/invite/${token}`,
    },
    201,
  );
});

workspaceRoutes.delete("/:id/invitations/:invitationId", async (c) => {
  const id = c.req.param("id");
  const invitationId = c.req.param("invitationId");
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(invitationId).success) {
    return fail(c, 400, "invalid_id", "Invalid identifier.");
  }

  const { data, error } = await c
    .get("db")
    .from("invitations")
    .delete()
    .eq("id", invitationId)
    .eq("workspace_id", id)
    .select("id")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Invitation not found.");
  return c.body(null, 204);
});

// ------------------------------------------------------------ accept invite
export const invitationRoutes = new Hono<AppEnv>();

invitationRoutes.post("/accept", async (c) => {
  const parsed = await parseBody(c, acceptInviteSchema);
  if (!parsed.ok) return parsed.response;

  const { data, error } = await c.get("db").rpc("accept_invitation", {
    raw_token: parsed.data.token,
  });
  if (error) return failFromDb(c, error);
  return c.json({ workspaceId: data });
});
