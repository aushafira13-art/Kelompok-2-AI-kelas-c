import { Hono } from "hono";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";
import { profileUpdateSchema } from "../schemas";
import { parseBody } from "./helpers";

export const profileRoutes = new Hono<AppEnv>();

profileRoutes.get("/", async (c) => {
  const user = c.get("user");
  const db = c.get("db");

  const [{ data: profile, error }, { data: memberships, error: memberError }] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    db
      .from("workspace_members")
      .select("role, workspace:workspaces(id, name, slug, plan)")
      .eq("user_id", user.id),
  ]);

  if (error) return failFromDb(c, error);
  if (memberError) return failFromDb(c, memberError);

  return c.json({
    user: { id: user.id, email: user.email },
    profile,
    workspaces: (memberships ?? []).map((row) => ({
      ...(row.workspace as unknown as Record<string, unknown>),
      role: row.role,
    })),
  });
});

profileRoutes.patch("/", async (c) => {
  const parsed = await parseBody(c, profileUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const { data, error } = await c
    .get("db")
    .from("profiles")
    .update(parsed.data)
    .eq("id", c.get("user").id)
    .select("*")
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Profile not found.");
  return c.json({ profile: data });
});
