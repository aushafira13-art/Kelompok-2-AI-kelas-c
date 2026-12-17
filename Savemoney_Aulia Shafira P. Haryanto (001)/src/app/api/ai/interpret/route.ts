import { NextResponse } from "next/server";
import { interpretText } from "@/lib/ai/interpret";
import { getCurrentUser } from "@/lib/auth/current-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Kategorisasi dari teks/transkrip suara. Butuh sesi login. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, code: "unauthorized", message: "Silakan masuk dulu." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "invalid_input", message: "Permintaan tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const text = typeof (body as { text?: unknown })?.text === "string" ? (body as { text: string }).text : "";

  const outcome = await interpretText(user.id, text);
  if (!outcome.ok) {
    return NextResponse.json(outcome, {
      status: outcome.code === "rate_limited" ? 429 : 400,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return NextResponse.json(outcome, { headers: { "Cache-Control": "no-store" } });
}
