import { useState, type FormEvent } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CalendarClock, CheckCircle2, Copy, Loader2, ListTodo, TriangleAlert, UserPlus, Users } from "lucide-react";
import { AiInsights } from "@/features/ai/AiInsights";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useInviteMember, useInvitations, useWorkspaceMetrics } from "@/features/workspaces/queries";
import { useTasks } from "@/features/workspaces/product-queries";
import { ApiError } from "@/lib/api";
import type { WorkspaceOutletContext } from "./WorkspaceLayout";

export function OverviewPage() {
  const { t } = useTranslation();
  const { workspace, members, role } = useOutletContext<WorkspaceOutletContext>();
  const { data: metricsData, isLoading: metricsLoading } = useWorkspaceMetrics(workspace.id);
  const metrics = metricsData?.metrics;
  const canInvite = role === "owner" || role === "admin";
  const { data: tasksData } = useTasks(workspace.id);
  const tasks = tasksData?.tasks ?? [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = tasks
    .filter((task) => task.due_date && task.status !== "done")
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
    .slice(0, 5);
  const recent = [...tasks]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 5);

  const cards = [
    { key: "projects", label: t("app.overview.metrics.projects"), value: metrics?.projects, icon: ListTodo },
    { key: "tasks", label: t("app.overview.metrics.tasks"), value: metrics?.tasks, icon: ListTodo },
    {
      key: "completed",
      label: t("app.overview.metrics.completed"),
      value: metrics?.completed_tasks,
      icon: CheckCircle2,
    },
    {
      key: "overdue",
      label: t("app.overview.metrics.overdue"),
      value: metrics?.overdue_tasks,
      icon: TriangleAlert,
    },
    { key: "members", label: t("app.overview.metrics.members"), value: metrics?.members, icon: Users },
    {
      key: "meetings",
      label: t("app.overview.metrics.meetings"),
      value: metrics?.upcoming_meetings,
      icon: CalendarClock,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">{t("app.overview.title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("app.overview.subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.key}>
            <CardContent className="flex flex-col gap-1 p-4">
              <span className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <card.icon className="size-3.5" aria-hidden="true" />
                {card.label}
              </span>
              <span className="font-display text-2xl font-semibold text-ink">
                {metricsLoading ? "—" : (card.value ?? 0)}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-display text-base font-semibold text-ink">{t("app.overview.members.title")}</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {members.length === 0 ? (
                <li className="text-sm text-ink-muted">{t("app.overview.members.empty")}</li>
              ) : (
                members.map((member) => (
                  <li key={member.user_id} className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-sm font-semibold text-primary-700">
                      {(member.profile?.full_name ?? "?").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                      {member.profile?.full_name ?? member.user_id.slice(0, 8)}
                    </span>
                    <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-ink-soft">
                      {t(`app.roles.${member.role}`)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </CardContent>
        </Card>

        {canInvite ? <InviteCard workspaceId={workspace.id} /> : null}
      </div>

      <AiInsights workspaceId={workspace.id} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-display text-base font-semibold text-ink">{t("app.overview.deadlines.title")}</h3>
            {upcoming.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">{t("app.overview.deadlines.empty")}</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2.5">
                {upcoming.map((task) => {
                  const due = task.due_date ? new Date(`${task.due_date}T00:00:00`) : null;
                  const overdue = due ? due < today : false;
                  return (
                    <li key={task.id} className="flex items-center justify-between gap-3">
                      <Link
                        to={`/app/w/${workspace.id}/projects/${task.project_id}`}
                        className="min-w-0 flex-1 truncate text-sm font-medium text-ink hover:text-primary-600"
                      >
                        {task.title}
                      </Link>
                      <span
                        className={
                          overdue
                            ? "shrink-0 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700"
                            : "shrink-0 rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-soft"
                        }
                      >
                        {overdue ? t("app.overview.deadlines.overdue") : due?.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <h3 className="font-display text-base font-semibold text-ink">{t("app.overview.activity.title")}</h3>
            {recent.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">{t("app.overview.activity.empty")}</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2.5">
                {recent.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">
                      <span className="font-medium">{task.title}</span>{" "}
                      <span className="text-ink-muted">{t("app.overview.activity.updated")}</span>
                    </span>
                    <span className="shrink-0 text-xs text-ink-muted">
                      {new Date(task.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InviteCard({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation();
  const invite = useInviteMember(workspaceId);
  const { data } = useInvitations(workspaceId);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [formError, setFormError] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setInviteUrl(null);
    try {
      const result = await invite.mutateAsync({ email: email.trim(), role: inviteRole });
      setInviteUrl(result.inviteUrl);
      setEmail("");
      setCopied(false);
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : t("app.errors.loadFailed"));
    }
  };

  const copy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <h3 className="font-display text-base font-semibold text-ink">{t("app.overview.invite.title")}</h3>
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="invite-email">{t("app.overview.invite.email")}</Label>
            <Input
              id="invite-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("auth.fields.emailPlaceholder")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="invite-role">{t("app.overview.invite.role")}</Label>
            <Select
              id="invite-role"
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as "admin" | "member")}
            >
              <option value="member">{t("app.roles.member")}</option>
              <option value="admin">{t("app.roles.admin")}</option>
            </Select>
          </div>
          {formError ? (
            <p role="alert" className="text-sm font-medium text-rose-600">
              {formError}
            </p>
          ) : null}
          <Button type="submit" disabled={invite.isPending}>
            {invite.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <UserPlus aria-hidden="true" />}
            {t("app.overview.invite.submit")}
          </Button>
        </form>

        {inviteUrl ? (
          <div className="mt-4 rounded-2xl bg-mint-soft p-3">
            <p className="text-xs font-medium text-ink-soft">{t("app.overview.invite.success")}</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl bg-surface px-2.5 py-2 text-xs text-ink">{inviteUrl}</code>
              <Button size="sm" variant="outline" onClick={copy}>
                <Copy aria-hidden="true" />
                {copied ? t("app.actions.copied") : t("app.actions.copy")}
              </Button>
            </div>
          </div>
        ) : null}

        <ul className="mt-4 flex flex-col gap-2">
          {(data?.invitations ?? []).length === 0 ? (
            <li className="text-xs text-ink-muted">{t("app.overview.invite.empty")}</li>
          ) : (
            data?.invitations.map((invitation) => (
              <li key={invitation.id} className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                <span className="truncate">{invitation.email}</span>
                <span className="rounded-full bg-canvas px-2 py-0.5 font-medium">{invitation.status}</span>
              </li>
            ))
          )}
        </ul>
      </CardContent>
    </Card>
  );
}
