import { Hono } from "hono";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";
import { uuidSchema } from "../schemas";

export const notificationRoutes = new Hono<AppEnv>();

notificationRoutes.get("/", async (c) => {
  const db = c.get("db");
  const userId = c.get("user").id;
  const limit = Math.min(Number(c.req.query("limit") ?? 30) || 30, 100);

  const [{ data, error }, { count, error: countError }] = await Promise.all([
    db
      .from("notifications")
      .select("id, workspace_id, type, title, body, link, read_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
  ]);

  if (error) return failFromDb(c, error);
  if (countError) return failFromDb(c, countError);
  return c.json({ notifications: data ?? [], unread: count ?? 0 });
});

notificationRoutes.post("/:id/read", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid notification id.");

  const { data, error } = await c
    .get("db")
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", c.get("user").id)
    .select("id, read_at")
    .maybeSingle();
  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 404, "not_found", "Notification not found.");
  return c.json({ notification: data });
});

notificationRoutes.post("/read-all", async (c) => {
  const { error } = await c
    .get("db")
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", c.get("user").id)
    .is("read_at", null);
  if (error) return failFromDb(c, error);
  return c.json({ ok: true });
});
