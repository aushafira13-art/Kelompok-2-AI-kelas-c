import { NextResponse } from "next/server";
import { interpretReceipt } from "@/lib/ai/receipt";
import { getCurrentUser } from "@/lib/auth/current-user";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** OCR struk lewat model vision. Gambar tidak pernah disimpan di server. */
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
      { ok: false, code: "invalid_image", message: "Foto tidak terbaca. Coba pilih ulang." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const imageDataUrl =
    typeof (body as { imageDataUrl?: unknown })?.imageDataUrl === "string"
      ? (body as { imageDataUrl: string }).imageDataUrl
      : "";

  const outcome = await interpretReceipt(user.id, imageDataUrl);
  if (!outcome.ok) {
    const status =
      outcome.code === "rate_limited"
        ? 429
        : outcome.code === "invalid_image"
          ? 422
          : outcome.code === "not_configured"
            ? 503
            : 200;
    return NextResponse.json(outcome, { status, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(outcome, { headers: { "Cache-Control": "no-store" } });
}
