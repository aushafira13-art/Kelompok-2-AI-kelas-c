import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CalendarDays, FolderKanban, LayoutDashboard, Loader2, Settings, Users } from "lucide-react";
import { useWorkspace } from "@/features/workspaces/queries";
import { ApiError, type WorkspaceMember, type WorkspaceSummary } from "@/lib/api";
import { useAuth } from "@/features/auth/auth-context";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "", labelKey: "app.nav.dashboard", icon: LayoutDashboard, end: true },
  { to: "projects", labelKey: "app.nav.projects", icon: FolderKanban, end: false },
  { to: "calendar", labelKey: "app.nav.calendar", icon: CalendarDays, end: false },
  { to: "members", labelKey: "app.nav.members", icon: Users, end: false },
  { to: "settings", labelKey: "app.nav.settings", icon: Settings, end: false },
] as const;

export function WorkspaceLayout() {
  const { t } = useTranslation();
  const { workspaceId = "" } = useParams();
  const { session } = useAuth();
  const { data, isLoading, error } = useWorkspace(workspaceId);

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-16 text-sm text-ink-muted" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        {t("app.actions.loading")}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error instanceof ApiError ? error.message : t("app.errors.loadFailed")}
        </p>
        <Link to="/app" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("app.shell.backToWorkspaces")}
        </Link>
      </div>
    );
  }

  const { workspace, members } = data;
  const role = members.find((member) => member.user_id === session?.user.id)?.role ?? "member";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row">
      <aside className="lg:w-56 lg:shrink-0">
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{workspace.plan}</p>
          <h1 className="mt-1 truncate font-display text-lg font-semibold text-ink" title={workspace.name}>
            {workspace.name}
          </h1>
          <nav className="mt-4 flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={workspace.name}>
            {navItems.map((item) => (
              <NavLink
                key={item.labelKey}
                to={item.to ? `/app/w/${workspace.id}/${item.to}` : `/app/w/${workspace.id}`}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "inline-flex shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary-50 text-primary-700"
                      : "text-ink-soft hover:bg-primary-50 hover:text-ink",
                  )
                }
              >
                <item.icon className="size-4" aria-hidden="true" />
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>
        </div>
        <p className="mt-3 px-1 text-xs text-ink-muted">
          {t("app.workspaces.memberCount", { count: members.length })}
        </p>
      </aside>

      <section className="min-w-0 flex-1">
        <Outlet context={{ workspace, members, role }} />
      </section>
    </div>
  );
}

export type WorkspaceOutletContext = {
  workspace: WorkspaceSummary;
  members: WorkspaceMember[];
  role: "owner" | "admin" | "member";
};
