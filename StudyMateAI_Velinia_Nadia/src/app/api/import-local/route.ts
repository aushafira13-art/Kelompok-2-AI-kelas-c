import { db } from "@/lib/db";
import { currentUserId, unauthorized } from "@/lib/require-user";
import { MAX_STATE_CHARS, isAllowedKey } from "@/lib/state-keys";

/**
 * One-time migration of localStorage data into the signed-in account.
 * Existing server values win — the import never overwrites newer data.
 */
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();

  let body: { data?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const data = body.data;
  if (!data || typeof data !== "object") {
    return Response.json({ error: "Expected { data: { key: value } }." }, { status: 400 });
  }

  const imported: string[] = [];
  const skipped: string[] = [];

  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (!isAllowedKey(key)) {
      skipped.push(key);
      continue;
    }
    const serialised = JSON.stringify(value ?? null);
    if (serialised.length > MAX_STATE_CHARS) {
      skipped.push(key);
      continue;
    }

    const existing = await db.stateDoc.findUnique({
      where: { userId_key: { userId, key } },
    });
    if (existing) {
      skipped.push(key);
      continue;
    }

    await db.stateDoc.create({ data: { userId, key, value: serialised } });
    imported.push(key);
  }

  return Response.json({ imported, skipped });
}
