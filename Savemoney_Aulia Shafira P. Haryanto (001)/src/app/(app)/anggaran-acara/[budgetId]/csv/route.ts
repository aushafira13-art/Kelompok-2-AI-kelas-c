import { getCurrentUser } from "@/lib/auth/current-user";
import { getEventBudget } from "@/lib/queries/eventbudget";
import { budgetCsvRows, toCsv } from "@/lib/eventbudget/calc";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "anggaran-acara"
  );
}

export async function GET(_request: Request, { params }: { params: Promise<{ budgetId: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Silakan masuk dulu.", { status: 401 });
  }
  if (user.mode !== "mahasiswa") {
    return new Response("Anggaran acara hanya tersedia di mode mahasiswa.", { status: 403 });
  }
  if (!(await isPro(user))) {
    return new Response(null, {
      status: 303,
      headers: { Location: `/langganan?fitur=${PRO_FEATURES.csvExport}` },
    });
  }

  const { budgetId } = await params;
  const budget = await getEventBudget(user.id, budgetId);
  if (!budget) {
    return new Response("Anggaran tidak ditemukan.", { status: 404 });
  }

  const csv = toCsv(
    budgetCsvRows({
      name: budget.name,
      eventType: budget.eventType,
      participants: budget.participants,
      reservePercent: budget.reservePercent,
      components: budget.components,
    }),
  );

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="anggaran-${slugify(budget.name)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
