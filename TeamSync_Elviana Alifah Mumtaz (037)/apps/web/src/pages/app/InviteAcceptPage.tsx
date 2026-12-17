import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageMeta } from "@/components/shared/PageMeta";
import { useAuth } from "@/features/auth/auth-context";
import { apiFetch, ApiError } from "@/lib/api";

export function InviteAcceptPage() {
  const { t } = useTranslation();
  const { token = "" } = useParams();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const accept = async () => {
    setStatus("working");
    setMessage(null);
    try {
      const { workspaceId } = await apiFetch<{ workspaceId: string }>("/api/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      navigate(`/app/w/${workspaceId}`, { replace: true });
    } catch (caught) {
      setStatus("error");
      setMessage(caught instanceof ApiError ? caught.message : t("app.errors.loadFailed"));
    }
  };

  return (
    <div className="mx-auto flex min-h-svh max-w-lg flex-col justify-center px-4 py-16">
      <PageMeta titleKey="app.overview.invite.title" />
      <Card>
        <CardContent className="flex flex-col gap-4 p-8">
          <h1 className="font-display text-xl font-semibold text-ink">{t("app.overview.invite.title")}</h1>
          {!session ? (
            <>
              <p className="text-sm text-ink-muted">{t("auth.login.subtitle")}</p>
              <Button onClick={() => navigate("/login", { state: { from: `/invite/${token}` } })}>
                {t("auth.login.submit")}
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-ink-muted">{t("app.workspaces.subtitle")}</p>
              {message ? (
                <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {message}
                </p>
              ) : null}
              <Button onClick={accept} disabled={status === "working"}>
                {status === "working" ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {t("app.workspaces.open")}
              </Button>
            </>
          )}
          <Link to="/app" className="text-sm font-semibold text-primary-600 hover:underline">
            {t("app.shell.backToWorkspaces")}
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
