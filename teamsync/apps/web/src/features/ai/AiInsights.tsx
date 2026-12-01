import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiError, apiFetch } from "@/lib/api";

type WorkloadResult = {
  summary: string;
  imbalances: { member: string; note: string }[];
  suggestions: { task_id: string; suggested_assignee_id: string; reason: string }[];
};

type SummaryResult = {
  summary: string;
  bottlenecks: string[];
  recommendations: string[];
};

export function AiInsights({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation();
  const [workload, setWorkload] = useState<WorkloadResult | null>(null);
  const [summary, setSummary] = useState<SummaryResult | null>(null);
  const [pending, setPending] = useState<"workload" | "summary" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "workload" | "summary") {
    setPending(kind);
    setError(null);
    try {
      if (kind === "workload") {
        const result = await apiFetch<WorkloadResult>("/api/ai/workload", {
          method: "POST",
          body: JSON.stringify({ workspace_id: workspaceId }),
        });
        setWorkload(result);
      } else {
        const result = await apiFetch<SummaryResult>("/api/ai/summary", {
          method: "POST",
          body: JSON.stringify({ workspace_id: workspaceId }),
        });
        setSummary(result);
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("app.ai.genericError"));
    } finally {
      setPending(null);
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-base font-semibold text-ink">
            <Sparkles className="size-4 text-primary-500" aria-hidden="true" />
            {t("app.ai.insights.title")}
          </h3>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => run("workload")} disabled={pending !== null}>
              {pending === "workload" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
              {t("app.ai.insights.workload")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => run("summary")} disabled={pending !== null}>
              {pending === "summary" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
              {t("app.ai.insights.summary")}
            </Button>
          </div>
        </div>
        <p className="mt-1 text-xs text-ink-muted">{t("app.ai.insights.body")}</p>

        {error ? (
          <p role="alert" className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        ) : null}

        {workload ? (
          <div className="mt-4 space-y-3 text-sm">
            <p className="text-ink-soft">{workload.summary}</p>
            {workload.imbalances.length > 0 ? (
              <ul className="space-y-1.5">
                {workload.imbalances.map((entry) => (
                  <li key={entry.member} className="flex items-start gap-2 rounded-xl bg-peach-soft/60 px-2.5 py-1.5 text-xs text-ink-soft">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-ink">{entry.member}</strong>: {entry.note}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {workload.suggestions.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-ink-muted">
                {workload.suggestions.map((suggestion) => (
                  <li key={`${suggestion.task_id}-${suggestion.suggested_assignee_id}`} className="rounded-xl bg-canvas px-2.5 py-1.5">
                    {suggestion.reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {summary ? (
          <div className="mt-4 space-y-3 text-sm">
            <p className="text-ink-soft">{summary.summary}</p>
            {summary.bottlenecks.length > 0 ? (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {t("app.ai.insights.bottlenecks")}
                </h4>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-soft">
                  {summary.bottlenecks.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {summary.recommendations.length > 0 ? (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {t("app.ai.insights.recommendations")}
                </h4>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-soft">
                  {summary.recommendations.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {!workload && !summary && !error ? (
          <p className="mt-3 text-xs text-ink-muted">{t("app.ai.insights.empty")}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
