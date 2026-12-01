import type { Context } from "hono";
import type { z } from "zod";
import { fail } from "../lib/http";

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
