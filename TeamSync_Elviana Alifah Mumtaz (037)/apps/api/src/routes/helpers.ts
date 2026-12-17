import type { Context } from "hono";
import type { z } from "zod";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";

type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: Response };

/** JSON body → zod. Malformed JSON and invalid payloads both come back as 422. */
export async function parseBody<S extends z.ZodType>(
  c: Context,
  schema: S,
): Promise<ParseResult<z.infer<S>>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, response: fail(c, 400, "invalid_json", "Request body must be JSON.") };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: fail(
        c,
        422,
        "validation_error",
        "Please check the highlighted fields.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

type MemberCheck =
  | { ok: true; role: "owner" | "admin" | "member" }
  | { ok: false; response: Response };

/** Confirms the caller belongs to the workspace, optionally with one of the given roles. */
export async function requireMember(
  c: Context<AppEnv>,
  workspaceId: string,
  roles?: Array<"owner" | "admin" | "member">,
): Promise<MemberCheck> {
  const { data, error } = await c
    .get("db")
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", c.get("user").id)
    .maybeSingle();

  if (error) return { ok: false, response: failFromDb(c, error) };
  if (!data) return { ok: false, response: fail(c, 403, "forbidden", "You are not a member of this workspace.") };

  const role = data.role as "owner" | "admin" | "member";
  if (roles && !roles.includes(role)) {
    return { ok: false, response: fail(c, 403, "forbidden", "Your role cannot perform this action.") };
  }
  return { ok: true, role };
}

