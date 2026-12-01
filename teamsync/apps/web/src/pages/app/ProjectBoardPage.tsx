import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Users,
  ChevronLeft,
  Clock,
  Flag,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AiTaskGenerator } from "@/features/ai/AiTaskGenerator";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { useWorkspaceContext } from "@/features/workspaces/context";
import {
  useAddComment,
  useComments,
  useProjectMembers,
  useSetProjectMembers,
  useCreateTask,
  useDeleteComment,
  useDeleteTask,
  useProjects,
  useTasks,
  useUpdateTask,
  type TaskInput,
} from "@/features/workspaces/product-queries";
import type { Task, TaskPriority, TaskStatus } from "@/lib/api";
import { cn } from "@/lib/utils";

const columns: TaskStatus[] = ["todo", "in_progress", "review", "done"];
const priorities: TaskPriority[] = ["low", "medium", "high", "urgent"];

const priorityTone: Record<TaskPriority, string> = {
  low: "bg-mint-soft text-emerald-700",
  medium: "bg-lavender-soft text-primary-700",
  high: "bg-peach-soft text-amber-700",
  urgent: "bg-rose-100 text-rose-700",
};

export function ProjectBoardPage() {
  const { t } = useTranslation();
  const { workspace, members, role } = useWorkspaceContext();
  const { projectId = "" } = useParams();
  const { data: projectsData } = useProjects(workspace.id, true);
  const project = projectsData?.projects.find((entry) => entry.id === projectId);

  const [search, setSearch] = useState("");
  const [assignee, setAssignee] = useState("");
  const [priority, setPriority] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [creatingIn, setCreatingIn] = useState<TaskStatus | null>(null);
  const [generating, setGenerating] = useState(false);

  const { data, isLoading, error } = useTasks(workspace.id, { projectId });
  const { data: rosterData } = useProjectMembers(projectId);
  const roster = rosterData?.members ?? [];
  const [managingRoster, setManagingRoster] = useState(false);
  const canManageRoster = role === "owner" || role === "admin";
  const updateTask = useUpdateTask(workspace.id);

  const tasks = useMemo(() => {
    const list = data?.tasks ?? [];
    return list.filter((task) => {
      if (search && !task.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (assignee && task.assignee_id !== assignee) return false;
      if (priority && task.priority !== priority) return false;
      return true;
    });
  }, [data, search, assignee, priority]);

  async function moveTask(task: Task, status: TaskStatus) {
    if (task.status === status) return;
    try {
      await updateTask.mutateAsync({ id: task.id, status });
      toast.success(t("app.board.moved"));
    } catch {
      toast.error(t("app.board.moveFailed"));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to={`/app/w/${workspace.id}/projects`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-primary-600"
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
            {t("app.board.back")}
          </Link>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
            {project?.name ?? t("app.board.allProjects")}
          </h2>
          {project?.deadline ? (
            <p className="mt-1 text-xs text-ink-muted">
              {new Date(project.deadline).toLocaleDateString(undefined, { dateStyle: "medium" })}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1 sm:flex" aria-label={t("app.board.roster.title")}>
            {roster.slice(0, 4).map((entry) => (
              <Avatar
                key={entry.user_id}
                name={entry.profile?.full_name ?? entry.user_id.slice(0, 2)}
                src={entry.profile?.avatar_url}
                size="sm"
              />
            ))}
            {roster.length === 0 ? (
              <span className="text-xs text-ink-muted">{t("app.board.roster.empty")}</span>
            ) : null}
          </span>
          {canManageRoster ? (
            <Button variant="outline" size="sm" onClick={() => setManagingRoster(true)}>
              <Users className="size-4" aria-hidden="true" />
              {t("app.board.roster.manage")}
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={() => setGenerating(true)}>
            <Sparkles className="size-4" aria-hidden="true" />
            {t("app.ai.tasks.title")}
          </Button>
          <Button size="sm" onClick={() => setCreatingIn("todo")}>
            <Plus className="size-4" aria-hidden="true" />
            {t("app.board.newTask")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          className="h-10 max-w-xs"
          placeholder={t("app.board.searchPlaceholder")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label={t("app.board.searchPlaceholder")}
        />
        <Select
          className="h-10 w-auto min-w-40"
          value={assignee}
          onChange={(event) => setAssignee(event.target.value)}
          aria-label={t("app.board.task.assignee")}
        >
          <option value="">{t("app.board.allAssignees")}</option>
          {members.map((member) => (
            <option key={member.user_id} value={member.user_id}>
              {member.profile?.full_name ?? member.user_id.slice(0, 8)}
            </option>
          ))}
        </Select>
        <Select
          className="h-10 w-auto min-w-36"
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
          aria-label={t("app.board.task.priority")}
        >
          <option value="">{t("app.board.allPriorities")}</option>
          {priorities.map((value) => (
            <option key={value} value={value}>
              {t(`app.board.priorities.${value}`)}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t("app.actions.loading")}
        </p>
      ) : error ? (
        <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {t("app.errors.loadFailed")}
        </p>
      ) : tasks.length === 0 && !search && !assignee && !priority ? (
        <EmptyState
          title={t("app.projects.empty.title")}
          body={t("app.board.emptyColumn")}
          action={
            <Button size="sm" onClick={() => setCreatingIn("todo")}>
              {t("app.board.task.create")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((status) => {
            const columnTasks = tasks.filter((task) => task.status === status);
            return (
              <section
                key={status}
                aria-label={t(`app.board.columns.${status}`)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const task = tasks.find((entry) => entry.id === dragging);
                  setDragging(null);
                  if (task) void moveTask(task, status);
                }}
                className="flex min-h-48 flex-col gap-2 rounded-3xl border border-line/80 bg-canvas/60 p-3"
              >
                <header className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-semibold text-ink">{t(`app.board.columns.${status}`)}</h3>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink-muted">
                    {columnTasks.length}
                  </span>
                </header>

                {columnTasks.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink-muted">
                    {t("app.board.emptyColumn")}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {columnTasks.map((task) => (
                      <li key={task.id}>
                        <article
                          draggable
                          onDragStart={() => setDragging(task.id)}
                          onDragEnd={() => setDragging(null)}
                          className={cn(
                            "group cursor-grab rounded-2xl border border-line bg-surface p-3 shadow-soft transition-shadow active:cursor-grabbing",
                            dragging === task.id && "opacity-60",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setOpenTask(task)}
                            className="block w-full text-left"
                          >
                            <p className="text-sm font-semibold text-ink">{task.title}</p>
                            {task.description ? (
                              <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{task.description}</p>
                            ) : null}
                          </button>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", priorityTone[task.priority])}>
                              <Flag className="size-3" aria-hidden="true" />
                              {t(`app.board.priorities.${task.priority}`)}
                            </span>
                            {task.due_date ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                                <Clock className="size-3" aria-hidden="true" />
                                {new Date(task.due_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                              </span>
                            ) : null}
                            <span className="ml-auto flex items-center gap-1.5">
                              {task.assignee ? (
                                <Avatar name={task.assignee.full_name} src={task.assignee.avatar_url} size="sm" />
                              ) : null}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                              <MessageSquare className="size-3" aria-hidden="true" />
                              {t("app.board.comments.title")}
                            </span>
                            <span className="flex gap-1">
                              {columns.indexOf(status) > 0 ? (
                                <button
                                  type="button"
                                  className="rounded-full p-1 text-ink-muted hover:bg-primary-50 hover:text-primary-600"
                                  aria-label={`${t("app.board.moved")}: ${t(`app.board.columns.${columns[columns.indexOf(status) - 1]}`)}`}
                                  onClick={() => moveTask(task, columns[columns.indexOf(status) - 1])}
                                >
                                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                              {columns.indexOf(status) < columns.length - 1 ? (
                                <button
                                  type="button"
                                  className="rounded-full p-1 text-ink-muted hover:bg-primary-50 hover:text-primary-600"
                                  aria-label={`${t("app.board.moved")}: ${t(`app.board.columns.${columns[columns.indexOf(status) + 1]}`)}`}
                                  onClick={() => moveTask(task, columns[columns.indexOf(status) + 1])}
                                >
                                  <ArrowRight className="size-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                            </span>
                          </div>
                        </article>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => setCreatingIn(status)}
                  className="mt-auto rounded-2xl px-3 py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-primary-600"
                >
                  + {t("app.board.newTask")}
                </button>
              </section>
            );
          })}
        </div>
      )}

      <AiTaskGenerator
        key={generating ? "ai" : "closed"}
        workspaceId={workspace.id}
        projectId={projectId}
        open={generating}
        onClose={() => setGenerating(false)}
      />

      <RosterDialog
        key={managingRoster ? "roster" : "closed"}
        open={managingRoster}
        projectId={projectId}
        members={members}
        selected={roster.map((entry) => entry.user_id)}
        onClose={() => setManagingRoster(false)}
      />

      <TaskDialog
        key={openTask?.id ?? creatingIn ?? "closed"}
        workspaceId={workspace.id}
        projectId={projectId}
        members={members}
        task={openTask}
        initialStatus={creatingIn}
        open={Boolean(openTask) || Boolean(creatingIn)}
        onClose={() => {
          setOpenTask(null);
          setCreatingIn(null);
        }}
      />
    </div>
  );
}

function RosterDialog({
  open,
  projectId,
  members,
  selected,
  onClose,
}: {
  open: boolean;
  projectId: string;
  members: ReturnType<typeof useWorkspaceContext>["members"];
  selected: string[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSetProjectMembers(projectId);
  const [picked, setPicked] = useState<string[]>(selected);

  function toggle(userId: string) {
    setPicked((current) =>
      current.includes(userId) ? current.filter((entry) => entry !== userId) : [...current, userId],
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync(picked);
      toast.success(t("app.board.roster.saved"));
      onClose();
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("app.board.roster.title")}
      description={t("app.board.roster.body")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("app.common.cancel")}
          </Button>
          <Button type="submit" form="roster-form" disabled={save.isPending}>
            {save.isPending ? t("app.common.saving") : t("app.board.roster.save")}
          </Button>
        </div>
      }
    >
      <form id="roster-form" onSubmit={submit}>
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {members.map((member) => {
            const name = member.profile?.full_name ?? member.user_id.slice(0, 8);
            return (
              <li key={member.user_id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 hover:bg-canvas">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-line text-primary-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                    checked={picked.includes(member.user_id)}
                    onChange={() => toggle(member.user_id)}
                  />
                  <Avatar name={name} src={member.profile?.avatar_url} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm text-ink">{name}</span>
                  <span className="text-xs text-ink-muted">{t(`app.roles.${member.role}`)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </form>
    </Dialog>
  );
}

function TaskDialog({
  workspaceId,
  projectId,
  members,
  task,
  initialStatus,
  open,
  onClose,
}: {
  workspaceId: string;
  projectId: string;
  members: ReturnType<typeof useWorkspaceContext>["members"];
  task: Task | null;
  initialStatus: TaskStatus | null;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateTask(workspaceId, projectId);
  const update = useUpdateTask(workspaceId);
  const remove = useDeleteTask(workspaceId);
  const [form, setForm] = useState<TaskInput>({
    title: task?.title ?? "",
    description: task?.description ?? "",
    status: task?.status ?? initialStatus ?? "todo",
    priority: task?.priority ?? "medium",
    assignee_id: task?.assignee_id ?? null,
    due_date: task?.due_date ?? null,
    estimated_hours: task?.estimated_hours ?? null,
  });

  const pending = create.isPending || update.isPending;
  const valid = form.title.trim().length >= 2;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    try {
      if (task) {
        await update.mutateAsync({ id: task.id, ...form });
        toast.success(t("app.board.updated"));
      } else {
        await create.mutateAsync(form);
        toast.success(t("app.board.created"));
      }
      onClose();
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  async function destroy() {
    if (!task) return;
    try {
      await remove.mutateAsync(task.id);
      toast.success(t("app.board.deleted"));
      onClose();
    } catch {
      toast.error(t("app.errors.actionFailed"));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={task ? task.title : t("app.board.task.create")}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {task ? (
            <Button variant="ghost" onClick={destroy} disabled={remove.isPending}>
              <Trash2 className="size-4 text-rose-500" aria-hidden="true" />
              {t("app.board.task.delete")}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("app.common.cancel")}
            </Button>
            <Button type="submit" form="task-form" disabled={!valid || pending}>
              {pending ? t("app.common.saving") : task ? t("app.common.save") : t("app.common.create")}
            </Button>
          </div>
        </div>
      }
    >
      <form id="task-form" className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="task-title">{t("app.board.task.title")}</Label>
          <Input
            id="task-title"
            required
            minLength={2}
            maxLength={160}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-description">{t("app.board.task.description")}</Label>
          <Textarea
            id="task-description"
            value={form.description ?? ""}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="task-status">{t("app.board.task.status")}</Label>
            <Select
              id="task-status"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value as TaskStatus })}
            >
              {columns.map((status) => (
                <option key={status} value={status}>
                  {t(`app.board.columns.${status}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-priority">{t("app.board.task.priority")}</Label>
            <Select
              id="task-priority"
              value={form.priority}
              onChange={(event) => setForm({ ...form, priority: event.target.value as TaskPriority })}
            >
              {priorities.map((value) => (
                <option key={value} value={value}>
                  {t(`app.board.priorities.${value}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-assignee">{t("app.board.task.assignee")}</Label>
            <Select
              id="task-assignee"
              value={form.assignee_id ?? ""}
              onChange={(event) => setForm({ ...form, assignee_id: event.target.value || null })}
            >
              <option value="">{t("app.common.unassigned")}</option>
              {members.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.profile?.full_name ?? member.user_id.slice(0, 8)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-due">{t("app.board.task.dueDate")}</Label>
            <Input
              id="task-due"
              type="date"
              value={form.due_date ?? ""}
              onChange={(event) => setForm({ ...form, due_date: event.target.value || null })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-hours">{t("app.board.task.hours")}</Label>
            <Input
              id="task-hours"
              type="number"
              min={0}
              step={0.5}
              value={form.estimated_hours ?? ""}
              onChange={(event) =>
                setForm({ ...form, estimated_hours: event.target.value ? Number(event.target.value) : null })
              }
            />
          </div>
        </div>
      </form>

      {task ? <CommentSection taskId={task.id} /> : null}
    </Dialog>
  );
}

function CommentSection({ taskId }: { taskId: string }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { data, isLoading } = useComments(taskId);
  const add = useAddComment(taskId);
  const remove = useDeleteComment(taskId);
  const [body, setBody] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    try {
      await add.mutateAsync(body.trim());
      setBody("");
    } catch {
      toast.error(t("app.board.comments.failed"));
    }
  }

  return (
    <section className="mt-6 border-t border-line/70 pt-5">
      <h3 className="font-display text-sm font-semibold text-ink">{t("app.board.comments.title")}</h3>

      {isLoading ? (
        <p className="mt-2 text-xs text-ink-muted">{t("app.actions.loading")}</p>
      ) : (data?.comments.length ?? 0) === 0 ? (
        <p className="mt-2 text-xs text-ink-muted">{t("app.board.comments.empty")}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {data?.comments.map((comment) => (
            <li key={comment.id} className="flex gap-2.5">
              <Avatar name={comment.author?.full_name ?? "?"} src={comment.author?.avatar_url} size="sm" />
              <div className="min-w-0 flex-1 rounded-2xl bg-canvas px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-ink">{comment.author?.full_name ?? "—"}</p>
                  <div className="flex items-center gap-1">
                    <time className="text-[11px] text-ink-muted" dateTime={comment.created_at}>
                      {new Date(comment.created_at).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}
                    </time>
                    {comment.author_id === session?.user.id ? (
                      <button
                        type="button"
                        onClick={() => remove.mutate(comment.id)}
                        aria-label={t("app.board.comments.delete")}
                        className="rounded-full p-1 text-ink-muted hover:text-rose-600"
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{comment.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="mt-3 flex items-end gap-2" onSubmit={submit}>
        <Textarea
          rows={2}
          className="min-h-11"
          placeholder={t("app.board.comments.placeholder")}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          aria-label={t("app.board.comments.placeholder")}
        />
        <Button type="submit" size="sm" disabled={!body.trim() || add.isPending}>
          {t("app.board.comments.submit")}
        </Button>
      </form>
    </section>
  );
}
