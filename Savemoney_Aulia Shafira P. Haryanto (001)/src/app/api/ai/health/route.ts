import { NextResponse } from "next/server";
import { checkAiHealth } from "@/lib/ai/health";
import { isAdminUser } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Endpoint tes Sumopod. Hanya untuk admin yang sudah login (kartunya ada di
 * /admin/ai) dan dibatasi per pengguna agar tidak bisa dipakai sebagai proxy
 * gratis. Non-admin mendapat 404 tanpa membocorkan endpoint.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk dulu untuk menguji layanan AI." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isAdminUser(user)) {
    return NextResponse.json({ error: "Tidak ditemukan." }, { status: 404 });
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
