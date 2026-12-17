import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ScrollText } from "lucide-react";

import { listAdminActionsPage } from "@/lib/admin/audit";
import { adminActionLabel } from "@/lib/admin/labels";
import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { formatDateID, formatTimeID } from "@/lib/date";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Log" };

function logHref(page: number): string {
  return page > 1 ? `/admin/log?halaman=${page}` : "/admin/log";
}

export default async function AdminLogPage({
  searchParams,
}: {
  searchParams: Promise<{ halaman?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const list = await listAdminActionsPage(prisma, { page: sp.halaman });

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Log admin</h1>
        <p className="mt-1 text-sm text-muted">
          Setiap aksi yang mengubah data tercatat satu baris: waktu, admin, aksi, target, catatan.
        </p>
      </header>

      <p className="text-xs text-muted">
        {list.total} tindakan · halaman {list.page} dari {list.pageCount}
      </p>

      {list.rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-5 py-10 text-center">
          <ScrollText className="h-6 w-6 text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">Belum ada tindakan admin yang tercatat.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.rows.map((action) => (
            <li key={action.id} className="card flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{adminActionLabel(action.action)}</p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  Target: {action.targetLabel ?? action.targetEmail ?? action.targetUserId}
                </p>
                <p className="mt-0.5 break-words text-xs text-ink">{action.note}</p>
                <p className="mt-1 text-[11px] text-muted">
                  {formatDateID(action.createdAt)} {formatTimeID(action.createdAt)} WIB · oleh{" "}
                  {action.adminEmail}
                </p>
              </div>
              <Badge tone={action.action === "delete_plan" || action.action === "revoke_pro" ? "neutral" : "brand"}>
                {action.action}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {list.pageCount > 1 ? (
        <nav aria-label="Halaman log" className="flex items-center justify-between gap-2">
          {list.page > 1 ? (
            <Link
              href={logHref(list.page - 1)}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Sebelumnya
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted">
            {list.page} / {list.pageCount}
          </span>
          {list.page < list.pageCount ? (
            <Link
              href={logHref(list.page + 1)}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              Berikutnya
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
