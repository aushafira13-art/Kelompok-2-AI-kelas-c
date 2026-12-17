import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, UserRound } from "lucide-react";

import { grantProAction, revokeProAction } from "@/lib/actions/admin";
import { listUsersForAdmin } from "@/lib/admin/users";
import { requireAdminPage } from "@/lib/auth/admin";
import { prisma } from "@/lib/db";
import { formatDateID } from "@/lib/date";
import { listActivePlans } from "@/lib/payments/payments";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Pengguna" };

const RESULT_MESSAGES: Record<string, { tone: "success" | "warning" | "danger"; text: string }> = {
  pro_diberikan: { tone: "success", text: "Langganan Pro diberikan dan tercatat di log admin." },
  pro_diperpanjang: {
    tone: "success",
    text: "Langganan Pro diperpanjang dari tanggal berakhir sebelumnya dan tercatat di log admin.",
  },
  pro_dicabut: { tone: "success", text: "Langganan Pro dicabut dan tercatat di log admin." },
  sudah_diproses: {
    tone: "warning",
    text: "Aksi ini sudah pernah diproses; tidak ada perubahan ganda.",
  },
  bukan_pro: { tone: "warning", text: "Pengguna ini memang tidak sedang berlangganan Pro." },
  catatan_kosong: { tone: "danger", text: "Catatan wajib diisi." },
  paket_tidak_ada: { tone: "danger", text: "Paket tidak ditemukan atau tidak aktif." },
  pengguna_tidak_ada: { tone: "danger", text: "Pengguna tidak ditemukan." },
  tidak_valid: { tone: "danger", text: "Permintaan tidak valid. Muat ulang halaman lalu coba lagi." },
};

const MODE_LABEL: Record<string, string> = {
  mahasiswa: "Mahasiswa",
  pedagang: "Pedagang",
};

function usersHref(params: { q?: string; halaman?: number }): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.halaman && params.halaman > 1) search.set("halaman", String(params.halaman));
  const qs = search.toString();
  return qs ? `/admin/pengguna?${qs}` : "/admin/pengguna";
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; halaman?: string; hasil?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const now = new Date();

  const [list, plans] = await Promise.all([
    listUsersForAdmin(prisma, { query: sp.q, page: sp.halaman, now }),
    listActivePlans(prisma),
  ]);

  const result = sp.hasil ? RESULT_MESSAGES[sp.hasil] : null;
  const pageParam = String(list.page);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Pengguna</h1>
        <p className="mt-1 text-sm text-muted">
          Hanya identitas, mode, dan status langganan. Data keuangan pengguna tidak ditampilkan di
          area admin.
        </p>
      </header>

      {result ? (
        <div
          role="status"
          className={
            result.tone === "danger"
              ? "rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
              : result.tone === "warning"
                ? "rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-ink"
                : "rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand-strong dark:text-brand"
          }
        >
          {result.text}
        </div>
      ) : null}

      <form action="/admin/pengguna" method="get" className="flex gap-2" role="search">
        <label htmlFor="admin-user-search" className="sr-only">
          Cari email atau nama
        </label>
        <Input
          id="admin-user-search"
          name="q"
          type="search"
          defaultValue={list.query}
          placeholder="Cari email atau nama"
          maxLength={80}
          autoComplete="off"
          className="h-11"
        />
        <Button type="submit" className="shrink-0">
          <Search className="h-4 w-4" aria-hidden="true" />
          Cari
        </Button>
      </form>

      <p className="text-xs text-muted">
        {list.total} pengguna{list.query ? ` untuk “${list.query}”` : ""} · halaman {list.page} dari{" "}
        {list.pageCount}
      </p>

      {list.rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-5 py-10 text-center">
          <UserRound className="h-6 w-6 text-muted" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">Tidak ada pengguna yang cocok</p>
          <p className="text-xs text-muted">Coba kata kunci lain atau kosongkan pencarian.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.rows.map((user) => (
            <li key={user.id} className="card space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                  <p className="mt-1 text-xs text-muted">
                    {MODE_LABEL[user.mode] ?? user.mode} · daftar {formatDateID(user.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <Badge tone={user.pro ? "brand" : "neutral"}>{user.pro ? "Pro" : "Gratis"}</Badge>
                  {user.pro && user.proEndsAt ? (
                    <p className="mt-1 text-[11px] text-muted">
                      Berakhir {formatDateID(user.proEndsAt)}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
                <form action={grantProAction} className="space-y-2">
                  <input type="hidden" name="targetUserId" value={user.id} />
                  <input type="hidden" name="requestKey" value={crypto.randomUUID()} />
                  <input type="hidden" name="q" value={list.query} />
                  <input type="hidden" name="halaman" value={pageParam} />
                  <label
                    htmlFor={`plan-${user.id}`}
                    className="block text-xs font-medium text-muted"
                  >
                    Paket untuk diberikan
                  </label>
                  <select
                    id={`plan-${user.id}`}
                    name="planCode"
                    required
                    defaultValue={plans[0]?.code ?? ""}
                    className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
                  >
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.code}>
                        {plan.name} · {plan.durationDays} hari
                      </option>
                    ))}
                  </select>
                  <label
                    htmlFor={`grant-note-${user.id}`}
                    className="block text-xs font-medium text-muted"
                  >
                    Catatan (wajib)
                  </label>
                  <Input
                    id={`grant-note-${user.id}`}
                    name="note"
                    required
                    maxLength={200}
                    placeholder="Alasan memberi Pro"
                    className="h-11"
                  />
                  <Button type="submit" size="sm" className="w-full" disabled={plans.length === 0}>
                    Beri Pro
                  </Button>
                </form>

                <form action={revokeProAction} className="space-y-2">
                  <input type="hidden" name="targetUserId" value={user.id} />
                  <input type="hidden" name="requestKey" value={crypto.randomUUID()} />
                  <input type="hidden" name="q" value={list.query} />
                  <input type="hidden" name="halaman" value={pageParam} />
                  <label
                    htmlFor={`revoke-note-${user.id}`}
                    className="block text-xs font-medium text-muted"
                  >
                    Catatan pencabutan (wajib)
                  </label>
                  <Input
                    id={`revoke-note-${user.id}`}
                    name="note"
                    required
                    maxLength={200}
                    placeholder="Alasan mencabut Pro"
                    className="h-11"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={!user.pro}
                  >
                    Cabut Pro
                  </Button>
                  {!user.pro ? (
                    <p className="text-[11px] text-muted">Tombol aktif hanya untuk pengguna Pro.</p>
                  ) : null}
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.pageCount > 1 ? (
        <nav aria-label="Halaman pengguna" className="flex items-center justify-between gap-2">
          {list.page > 1 ? (
            <Link
              href={usersHref({ q: list.query, halaman: list.page - 1 })}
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
              href={usersHref({ q: list.query, halaman: list.page + 1 })}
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
