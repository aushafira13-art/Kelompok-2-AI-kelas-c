import { Hono } from "hono";
import type { AppEnv } from "../env";
import { fail, failFromDb } from "../lib/http";
import { availabilitySchema, meetingCreateSchema, meetingUpdateSchema, uuidSchema } from "../schemas";
import { parseBody, requireMember } from "./helpers";

export const meetingRoutes = new Hono<AppEnv>();

const MEETING_SELECT =
  "id, workspace_id, project_id, title, description, starts_at, ends_at, location, status, created_by, created_at";

meetingRoutes.get("/", async (c) => {
  const workspaceId = c.req.query("workspace_id");
  if (!workspaceId || !uuidSchema.safeParse(workspaceId).success) {
    return fail(c, 400, "invalid_id", "workspace_id is required.");
  }
  const member = await requireMember(c, workspaceId);
  if (!member.ok) return member.response;

  let query = c.get("db").from("meetings").select(MEETING_SELECT).eq("workspace_id", workspaceId).order("starts_at");

  const from = c.req.query("from");
  if (from) query = query.gte("starts_at", from);
  const to = c.req.query("to");
  if (to) query = query.lte("starts_at", to);

  const { data, error } = await query;
  if (error) return failFromDb(c, error);
  return c.json({ meetings: data ?? [] });
});

meetingRoutes.post("/", async (c) => {
  const parsed = await parseBody(c, meetingCreateSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  const member = await requireMember(c, input.workspace_id);
  if (!member.ok) return member.response;

  const { data, error } = await c
    .get("db")
    .from("meetings")
    .insert({
      workspace_id: input.workspace_id,
      project_id: input.project_id ?? null,
      title: input.title,
      description: input.description ?? "",
      starts_at: input.starts_at,
      ends_at: input.ends_at,
      location: input.location ?? "",
      created_by: c.get("user").id,
    })
    .select(MEETING_SELECT)
    .maybeSingle();

  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot schedule meetings here.");
  return c.json({ meeting: data }, 201);
});

meetingRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid meeting id.");

  const parsed = await parseBody(c, meetingUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: existing, error: readError } = await db
    .from("meetings")
    .select("id, workspace_id, starts_at, ends_at, created_by")
    .eq("id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!existing) return fail(c, 404, "not_found", "Meeting not found.");

  const member = await requireMember(c, existing.workspace_id);
  if (!member.ok) return member.response;

  const isPrivileged = member.role === "owner" || member.role === "admin";
  if (!isPrivileged && existing.created_by !== c.get("user").id) {
    return fail(c, 403, "forbidden", "Only the organiser or an admin can change this meeting.");
  }

  const startsAt = parsed.data.starts_at ?? existing.starts_at;
  const endsAt = parsed.data.ends_at ?? existing.ends_at;
  if (new Date(endsAt) <= new Date(startsAt)) {
    return fail(c, 422, "validation_error", "The meeting must end after it starts.");
  }

  const { data, error } = await db.from("meetings").update(parsed.data).eq("id", id).select(MEETING_SELECT).maybeSingle();
  if (error) return failFromDb(c, error);
  if (!data) return fail(c, 403, "forbidden", "You cannot edit this meeting.");
  return c.json({ meeting: data });
});

meetingRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid meeting id.");

  const db = c.get("db");
  const { data: existing, error: readError } = await db
    .from("meetings")
    .select("id, workspace_id, created_by")
    .eq("id", id)
    .maybeSingle();
  if (readError) return failFromDb(c, readError);
  if (!existing) return fail(c, 404, "not_found", "Meeting not found.");

  const member = await requireMember(c, existing.workspace_id);
  if (!member.ok) return member.response;

  const isPrivileged = member.role === "owner" || member.role === "admin";
  if (!isPrivileged && existing.created_by !== c.get("user").id) {
    return fail(c, 403, "forbidden", "Only the organiser or an admin can delete this meeting.");
  }

  const { error } = await db.from("meetings").delete().eq("id", id);
  if (error) return failFromDb(c, error);
  return c.body(null, 204);
});

// ------------------------------------------------------------ availability
meetingRoutes.get("/:id/availability", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid meeting id.");

  const db = c.get("db");
  const { data: meeting, error: meetingError } = await db
    .from("meetings")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (meetingError) return failFromDb(c, meetingError);
  if (!meeting) return fail(c, 404, "not_found", "Meeting not found.");

  const member = await requireMember(c, meeting.workspace_id);
  if (!member.ok) return member.response;

  const { data, error } = await db
    .from("meeting_availability")
    .select("id, meeting_id, user_id, slot, available, member:profiles!meeting_availability_user_id_fkey(id, full_name)")
    .eq("meeting_id", id)
    .order("slot");
  if (error) return failFromDb(c, error);
  return c.json({ availability: data ?? [] });
});

meetingRoutes.put("/:id/availability", async (c) => {
  const id = c.req.param("id");
  if (!uuidSchema.safeParse(id).success) return fail(c, 400, "invalid_id", "Invalid meeting id.");

  const parsed = await parseBody(c, availabilitySchema);
  if (!parsed.ok) return parsed.response;

  const db = c.get("db");
  const { data: meeting, error: meetingError } = await db
    .from("meetings")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (meetingError) return failFromDb(c, meetingError);
  if (!meeting) return fail(c, 404, "not_found", "Meeting not found.");

  const member = await requireMember(c, meeting.workspace_id);
  if (!member.ok) return member.response;

  const userId = c.get("user").id;
  if (parsed.data.slots.length === 0) {
    const { error } = await db.from("meeting_availability").delete().eq("meeting_id", id).eq("user_id", userId);
    if (error) return failFromDb(c, error);
    return c.json({ availability: [] });
  }

  const { error } = await db.from("meeting_availability").upsert(
    parsed.data.slots.map((entry) => ({
      meeting_id: id,
      user_id: userId,
      slot: entry.slot,
      available: entry.available,
    })),
    { onConflict: "meeting_id,user_id,slot" },
  );
  if (error) return failFromDb(c, error);

  const { data, error: listError } = await db
    .from("meeting_availability")
    .select("id, meeting_id, user_id, slot, available")
    .eq("meeting_id", id)
    .eq("user_id", userId)
    .order("slot");
  if (listError) return failFromDb(c, listError);
  return c.json({ availability: data ?? [] });
});
