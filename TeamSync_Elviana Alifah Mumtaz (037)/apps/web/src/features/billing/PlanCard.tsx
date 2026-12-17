import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ApiError, apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

type Plan = "free" | "pro" | "organization";
type Interval = "monthly" | "yearly";

export type BillingInfo = {
  plan: Plan;
  limits: { max_workspaces: number | null; max_members: number | null; ai_enabled: boolean } | null;
  subscription: {
    plan: Plan;
    status: "active" | "past_due" | "canceled" | "expired" | "pending";
    provider: string;
    current_period_end?: string | null;
  };
  billing_configured: boolean;
  prices: Record<"pro" | "organization", Record<Interval, number>>;
};

const formatIdr = (amount: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);

export function PlanCard({ workspaceId, canManage }: { workspaceId: string; canManage: boolean }) {
  const { t } = useTranslation();
  const [interval, setInterval] = useState<Interval>("monthly");
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const queryClient = useQueryClient();

  const billing = useQuery({
    queryKey: ["workspace", workspaceId, "billing"],
    queryFn: () => apiFetch<BillingInfo>(`/api/billing/${workspaceId}`),
  });

  const checkout = useMutation({
    mutationFn: (plan: "pro" | "organization") =>
      apiFetch<{ redirect_url: string }>(`/api/billing/${workspaceId}/checkout`, {
        method: "POST",
        body: JSON.stringify({ plan, interval }),
      }),
    onSuccess: (data) => {
      window.location.assign(data.redirect_url);
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : t("app.billing.failed")),
  });

  const cancel = useMutation({
    mutationFn: () => apiFetch(`/api/billing/${workspaceId}/cancel`, { method: "POST" }),
    onSuccess: async () => {
      setCancelling(false);
      await queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : t("app.billing.failed")),
  });

  const info = billing.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink">{t("app.settings.plan")}</h3>
          <p className="text-sm text-ink-muted">{t("app.settings.planBody")}</p>
        </div>
        {info ? (
          <span className="rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary-700">
            {t(`app.billing.plans.${info.plan}`)}
            {info.subscription.status !== "active" ? ` · ${t(`app.billing.status.${info.subscription.status}`)}` : ""}
          </span>
        ) : null}
      </div>

      {billing.isPending ? (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t("app.common.loading")}
        </p>
      ) : null}

      {billing.isError ? (
        <p role="alert" className="rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {billing.error instanceof ApiError ? billing.error.message : t("app.errors.loadFailed")}
        </p>
      ) : null}

      {info ? (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-canvas px-3 py-2">
              <dt className="text-xs uppercase tracking-wide text-ink-muted">{t("app.billing.limits.members")}</dt>
              <dd className="text-sm font-semibold text-ink">
                {info.limits?.max_members ?? t("app.billing.unlimited")}
              </dd>
            </div>
            <div className="rounded-2xl bg-canvas px-3 py-2">
              <dt className="text-xs uppercase tracking-wide text-ink-muted">{t("app.billing.limits.workspaces")}</dt>
              <dd className="text-sm font-semibold text-ink">
                {info.limits?.max_workspaces ?? t("app.billing.unlimited")}
              </dd>
            </div>
            <div className="rounded-2xl bg-canvas px-3 py-2">
              <dt className="text-xs uppercase tracking-wide text-ink-muted">{t("app.billing.limits.ai")}</dt>
              <dd className="text-sm font-semibold text-ink">
                {info.limits?.ai_enabled ? t("app.billing.included") : t("app.billing.notIncluded")}
              </dd>
            </div>
          </dl>

          {info.subscription.current_period_end ? (
            <p className="text-xs text-ink-muted">
              {t("app.billing.renews", {
                date: new Date(info.subscription.current_period_end).toLocaleDateString(),
              })}
            </p>
          ) : null}

          <div className="flex items-center gap-1 rounded-full bg-canvas p-1 text-xs font-medium">
            {(["monthly", "yearly"] as Interval[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setInterval(value)}
                className={cn(
                  "rounded-full px-3 py-1 transition",
                  interval === value ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink",
                )}
                aria-pressed={interval === value}
              >
                {t(`app.billing.intervals.${value}`)}
              </button>
            ))}
          </div>

          {canManage ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {(["pro", "organization"] as const).map((plan) => {
                const current = info.plan === plan;
                return (
                  <div key={plan} className="rounded-2xl border border-line p-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-semibold text-ink">{t(`app.billing.plans.${plan}`)}</h4>
                      <span className="text-sm font-semibold text-primary-700">
                        {formatIdr(info.prices[plan][interval])}
                        <span className="text-xs font-normal text-ink-muted">
                          /{t(`app.billing.intervals.${interval}`)}
                        </span>
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant={current ? "outline" : "primary"}
                      className="mt-2 w-full"
                      disabled={current || checkout.isPending || !info.billing_configured}
                      onClick={() => {
                        setError(null);
                        checkout.mutate(plan);
                      }}
                    >
                      {checkout.isPending && checkout.variables === plan ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="size-4" aria-hidden="true" />
                      )}
                      {current ? t("app.billing.current") : t("app.billing.upgrade")}
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">{t("app.billing.ownerOnly")}</p>
          )}

          {canManage && info.plan !== "free" ? (
            <Button variant="ghost" size="sm" onClick={() => setCancelling(true)}>
              {t("app.billing.cancel")}
            </Button>
          ) : null}

          {!info.billing_configured ? (
            <p className="rounded-2xl bg-peach-soft/70 px-3 py-2 text-xs text-ink-soft">
              {t("app.billing.notConfigured")}
            </p>
          ) : null}
        </>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <Dialog
        open={cancelling}
        onClose={() => setCancelling(false)}
        title={t("app.billing.cancelTitle")}
        description={t("app.billing.cancelBody")}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelling(false)}>
              {t("app.common.cancel")}
            </Button>
            <Button variant="destructive" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
              {cancel.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {t("app.billing.cancelConfirm")}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-soft">{t("app.billing.cancelNote")}</p>
      </Dialog>
    </div>
  );
}
