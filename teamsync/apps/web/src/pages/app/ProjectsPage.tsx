import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Archive, ArchiveRestore, CalendarClock, FolderKanban, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ProgressBar } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspaceContext } from "@/features/workspaces/context";
import {
  useCreateProject,
  useDeleteProject,
  useProjects,
  useUpdateProject,
  type ProjectInput,
} from "@/features/workspaces/product-queries";
import type { Project, ProjectStatus } from "@/lib/api";
import { cn } from "@/lib/utils";

const statuses: ProjectStatus[] = ["planning", "active", "on_hold", "completed"];

export function ProjectsPage() {
  const { t } = useTranslation();
  const { workspace, role } = useWorkspaceContext();
  const canManage = role !== "member";
  const [showArchived, setShowArchived] = useState(false);
  const { data, isLoading, error } = useProjects(workspace.id, showArchived);
  const [editing, setEditing] = useState<Project | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState<Project | null>(null);
  const updateProject = useUpdateProject(workspace.id);

  async function toggleArchive(project: Project) {
    try {
      await updateProject.mutateAsync({ id: project.id, archived: !project.archived_at });
      toast.success(project.archived_at ? t("app.projects.updated") : t("app.projects.archived"));
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  const projects = data?.projects ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">{t("app.projects.title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("app.projects.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowArchived((value) => !value)}>
            {showArchived ? t("app.projects.hideArchived") : t("app.projects.showArchived")}
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {t("app.projects.new")}
          </Button>
        </div>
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
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="size-5" aria-hidden="true" />}
          title={showArchived ? t("app.projects.archivedEmpty") : t("app.projects.empty.title")}
          body={showArchived ? undefined : t("app.projects.empty.body")}
          action={
            showArchived ? undefined : (
              <Button size="sm" onClick={() => setCreating(true)}>
                {t("app.projects.create")}
              </Button>
            )
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <li key={project.id}>
              <Card className="flex h-full flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/app/w/${workspace.id}/projects/${project.id}`}
                      className="font-display text-lg font-semibold text-ink hover:text-primary-600"
                    >
                      {project.name}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-muted">
                      {project.description || t("app.projects.noTasks")}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                      project.status === "completed"
                        ? "bg-mint-soft text-emerald-700"
                        : project.status === "on_hold"
                          ? "bg-peach-soft text-amber-700"
                          : "bg-lavender-soft text-primary-700",
                    )}
                  >
                    {t(`app.projects.statuses.${project.status}`)}
                  </span>
                </div>

                <div className="space-y-2">
                  <ProgressBar value={project.progress} />
                  <p className="text-xs text-ink-muted">
                    {t("app.projects.progress", { done: project.done_count, total: project.task_count })}
                  </p>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <CalendarClock className="size-3.5" aria-hidden="true" />
                    {project.deadline
                      ? new Date(project.deadline).toLocaleDateString(undefined, { dateStyle: "medium" })
                      : t("app.common.none")}
                  </span>
                  <div className="flex items-center gap-1">
                    <Link
                      to={`/app/w/${workspace.id}/projects/${project.id}`}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-50"
                    >
                      {t("app.projects.open")}
                    </Link>
                    {canManage ? (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => setEditing(project)}>
                          {t("app.common.edit")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleArchive(project)}
                          aria-label={t("app.projects.archive")}
                        >
                          {project.archived_at ? (
                            <ArchiveRestore className="size-4" aria-hidden="true" />
                          ) : (
                            <Archive className="size-4" aria-hidden="true" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirming(project)}
                          aria-label={t("app.common.delete")}
                        >
                          <Trash2 className="size-4 text-rose-500" aria-hidden="true" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <ProjectFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        workspaceId={workspace.id}
        mode="create"
      />
      <ProjectFormDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        workspaceId={workspace.id}
        mode="edit"
        project={editing}
      />
      <DeleteProjectDialog project={confirming} workspaceId={workspace.id} onClose={() => setConfirming(null)} />
    </div>
  );
}

function ProjectFormDialog({
  open,
  onClose,
  workspaceId,
  mode,
  project,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  mode: "create" | "edit";
  project?: Project | null;
}) {
  const { t } = useTranslation();
  const create = useCreateProject(workspaceId);
  const update = useUpdateProject(workspaceId);
  const [form, setForm] = useState<ProjectInput>({
    name: project?.name ?? "",
    description: project?.description ?? "",
    status: project?.status ?? "planning",
    deadline: project?.deadline ?? null,
  });

  const pending = create.isPending || update.isPending;
  const valid = form.name.trim().length >= 2;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    try {
      if (mode === "create") {
        await create.mutateAsync(form);
        toast.success(t("app.projects.created"));
      } else if (project) {
        await update.mutateAsync({ id: project.id, ...form });
        toast.success(t("app.projects.updated"));
      }
      onClose();
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === "create" ? t("app.projects.create") : t("app.projects.save")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} type="button">
            {t("app.common.cancel")}
          </Button>
          <Button type="submit" form="project-form" disabled={!valid || pending}>
            {pending ? t("app.common.saving") : mode === "create" ? t("app.common.create") : t("app.common.save")}
          </Button>
        </div>
      }
    >
      <form id="project-form" className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="project-name">{t("app.projects.name")}</Label>
          <Input
            id="project-name"
            required
            minLength={2}
            maxLength={120}
            value={form.name}
            placeholder={t("app.projects.namePlaceholder")}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="project-description">{t("app.projects.description")}</Label>
          <Textarea
            id="project-description"
            value={form.description ?? ""}
            placeholder={t("app.projects.descriptionPlaceholder")}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="project-status">{t("app.projects.status")}</Label>
            <Select
              id="project-status"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value as ProjectStatus })}
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {t(`app.projects.statuses.${status}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-deadline">{t("app.projects.deadline")}</Label>
            <Input
              id="project-deadline"
              type="date"
              value={form.deadline ?? ""}
              onChange={(event) => setForm({ ...form, deadline: event.target.value || null })}
            />
          </div>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteProjectDialog({
  project,
  workspaceId,
  onClose,
}: {
  project: Project | null;
  workspaceId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const remove = useDeleteProject(workspaceId);

  async function destroy() {
    if (!project) return;
    try {
      await remove.mutateAsync(project.id);
      toast.success(t("app.projects.deleted"));
      onClose();
    } catch {
      toast.error(t("app.errors.actionFailed"));
    }
  }

  return (
    <Dialog
      open={Boolean(project)}
      onClose={onClose}
      title={t("app.projects.deleteTitle")}
      description={t("app.projects.deleteBody")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("app.common.cancel")}
          </Button>
          <Button variant="destructive" onClick={destroy} disabled={remove.isPending}>
            {remove.isPending ? t("app.common.deleting") : t("app.common.confirmDelete")}
          </Button>
        </div>
      }
    >
      <p className="text-sm font-medium text-ink">{project?.name}</p>
    </Dialog>
  );
}
