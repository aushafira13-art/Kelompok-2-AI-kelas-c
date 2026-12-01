import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { ConfigNotice } from "@/components/shared/ConfigNotice";
import { useAuth } from "./auth-context";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { configured, loading, session } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (!configured) {
    return (
      <div className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-6 px-6 py-16">
        <ConfigNotice />
        <Link to="/" className="text-center text-sm font-semibold text-primary-600 hover:underline">
          {t("common.actions.backHome")}
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="grid min-h-svh place-items-center" role="status" aria-live="polite">
        <Loader2 className="size-6 animate-spin text-primary-500" aria-hidden="true" />
        <span className="sr-only">{t("app.actions.loading")}</span>
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return <>{children}</>;
}
