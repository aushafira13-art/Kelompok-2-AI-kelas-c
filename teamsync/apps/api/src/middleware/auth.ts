import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../env";
import { userClient } from "../lib/db";
import { fail } from "../lib/http";

/** Requires `Authorization: Bearer <supabase access token>` and resolves the user. */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) return fail(c, 401, "missing_token", "Sign in to continue.");

  const db = userClient(c.env, token);
  const { data, error } = await db.auth.getUser(token);

  if (error || !data.user) return fail(c, 401, "invalid_token", "Your session has expired.");

  c.set("user", { id: data.user.id, email: data.user.email ?? null });
  c.set("token", token);
  c.set("db", db);
  await next();
};
