import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export type ApiErrorBody = {
  error: { code: string; message: string; details?: unknown };
};

export function fail(
  c: Context,
  status: ContentfulStatusCode,
  code: string,
  message: string,
  details?: unknown,
) {
  const body: ApiErrorBody = { error: { code, message } };
  if (details !== undefined) body.error.details = details;
  return c.json(body, status);
}

/** Turn a Postgres/Supabase failure into an HTTP response without leaking internals. */
export function failFromDb(c: Context, error: { message?: string; code?: string } | null) {
  const message = error?.message ?? "unknown_error";
  const known: Record<string, [ContentfulStatusCode, string]> = {
    workspace_limit_reached: [409, "workspace_limit_reached"],
    workspace_member_limit_reached: [409, "workspace_member_limit_reached"],
    assignee_not_a_member: [422, "assignee_not_a_member"],
    invitation_not_found: [404, "invitation_not_found"],
    invitation_expired: [410, "invitation_expired"],
    invitation_email_mismatch: [403, "invitation_email_mismatch"],
    not_a_workspace_member: [403, "not_a_workspace_member"],
    plan_change_requires_billing: [403, "plan_change_requires_billing"],
    not_authenticated: [401, "not_authenticated"],
  };

  for (const [needle, [status, code]] of Object.entries(known)) {
    if (message.includes(needle)) return fail(c, status, code, message);
  }

  if (error?.code === "PGRST116") return fail(c, 404, "not_found", "Resource not found.");
  if (error?.code === "42501" || /row-level security|permission denied/i.test(message)) {
    return fail(c, 403, "forbidden", "You are not allowed to do that.");
  }
  if (error?.code === "23505") return fail(c, 409, "conflict", "That value is already taken.");
  if (error?.code === "23503") return fail(c, 422, "invalid_reference", "Referenced record does not exist.");
  if (error?.code === "23514") return fail(c, 422, "invalid_value", "A value violates a database rule.");

  console.error("database_error", error);
  return fail(c, 500, "database_error", "The database rejected the request.");
}
