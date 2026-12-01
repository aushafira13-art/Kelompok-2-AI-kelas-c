import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LayoutGrid, LogOut } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { cn } from "@/lib/utils";

export function AppLayout() {
  const { t } = useTranslation();
  const { session, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const displayName = profile?.full_name ?? session?.user.email ?? "";

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-svh flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link to="/app" aria-label={t("app.shell.backToWorkspaces")}>
            <Logo />
          </Link>

          <nav className="ml-2 hidden items-center gap-1 sm:flex">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                cn(
                  "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive ? "bg-primary-50 text-primary-700" : "text-ink-soft hover:bg-primary-50",
                )
              }
            >
              {t("app.shell.backToWorkspaces")}
            </NavLink>
            <span className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm text-ink-muted">
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              {t("app.nav.dashboard")}
            </span>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <LanguageSwitcher />
            <div className="hidden max-w-40 truncate text-sm text-ink-soft sm:block" title={displayName}>
              {displayName}
            </div>
            <Button variant="outline" size="sm" onClick={handleSignOut} aria-label={t("app.shell.signOut")}>
              <LogOut aria-hidden="true" />
              <span className="hidden sm:inline">{t("app.shell.signOut")}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
