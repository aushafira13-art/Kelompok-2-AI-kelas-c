import { NextResponse } from "next/server";

import { buildAccountExport } from "@/lib/account/export";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Unduh seluruh data akun yang sedang login sebagai berkas JSON.
 * Hanya membaca data milik sesi sendiri; tanpa `$transaction`.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk dulu untuk mengekspor data." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const data = await buildAccountExport(prisma, user.id);
  if (!data) {
    return NextResponse.json(
      { error: "Akun tidak ditemukan." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const day = data.exportedAt.slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="savemoney-data-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
