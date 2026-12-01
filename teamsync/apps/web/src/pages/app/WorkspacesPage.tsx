import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Loader2, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useCreateWorkspace, useWorkspaces } from "@/features/workspaces/queries";
import { ApiError } from "@/lib/api";

export function WorkspacesPage() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useWorkspaces();
  const createWorkspace = useCreateWorkspace();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const workspaces = data?.workspaces ?? [];

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError(t("validation.minLength", { count: 2 }));
      return;
    }
    try {
      await createWorkspace.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setName("");
      setDescription("");
      setOpen(false);
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : t("app.errors.loadFailed"));
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{t("app.workspaces.title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("app.workspaces.subtitle")}</p>
        </div>
        <Button onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          <Plus aria-hidden="true" />
          {t("app.workspaces.create")}
        </Button>
      </div>

      {open ? (
        <Card className="mt-6">
          <CardContent className="pt-6">
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="workspace-name">{t("app.workspaces.name")}</Label>
                <Input
                  id="workspace-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t("app.workspaces.namePlaceholder")}
                  maxLength={60}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="workspace-description">{t("app.workspaces.description")}</Label>
                <Input
                  id="workspace-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t("app.workspaces.descriptionPlaceholder")}
                  maxLength={280}
                />
              </div>
              {formError ? (
                <p role="alert" className="text-sm font-medium text-rose-600">
                  {formError}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button type="submit" disabled={createWorkspace.isPending}>
                  {createWorkspace.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  {t("app.workspaces.create")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  {t("common.actions.backHome")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="mt-10 flex items-center gap-2 text-sm text-ink-muted" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {t("app.actions.loading")}
        </div>
      ) : error ? (
        <p role="alert" className="mt-10 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error instanceof ApiError ? error.message : t("app.errors.loadFailed")}
        </p>
      ) : workspaces.length === 0 ? (
        <Card className="mt-10">
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-primary-50 text-primary-600">
              <Users aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">{t("app.workspaces.empty.title")}</h2>
            <p className="max-w-sm text-sm text-ink-muted">{t("app.workspaces.empty.body")}</p>
            <Button className="mt-2" onClick={() => setOpen(true)}>
              <Plus aria-hidden="true" />
              {t("app.workspaces.create")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link
                to={`/app/w/${workspace.id}`}
                className="group flex h-full flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-6 shadow-soft transition-shadow hover:shadow-lift"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary-600">
                    {t(`app.roles.${workspace.role}`)}
                  </p>
                  <h2 className="mt-2 font-display text-lg font-semibold text-ink">{workspace.name}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-muted">
                    {workspace.description ?? t("app.workspaces.subtitle")}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600">
                  {t("app.workspaces.open")}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
