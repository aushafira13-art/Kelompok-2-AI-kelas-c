import { NextResponse } from "next/server";
import { checkAiHealth } from "@/lib/ai/health";
import { getCurrentUser } from "@/lib/auth/current-user";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Endpoint tes Sumopod. Hanya untuk pengguna yang sudah login dan dibatasi
 * per pengguna agar tidak bisa dipakai sebagai proxy gratis.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk dulu untuk menguji layanan AI." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limit = await rateLimit(`ai-health:${user.id}`, { limit: 10, windowMs: 60_000 });
  if (!limit.ok) {
    return NextResponse.json(
      {
        error: "Terlalu sering menguji koneksi. Coba lagi sebentar lagi.",
        retryAfterMs: limit.retryAfterMs,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)),
        },
      },
    );
  }

  const status = await checkAiHealth();
  return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
}
