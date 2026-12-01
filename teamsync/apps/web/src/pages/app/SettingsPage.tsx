import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PlanCard } from "@/features/billing/PlanCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspaceContext } from "@/features/workspaces/context";
import { useDeleteWorkspace, useUpdateWorkspace } from "@/features/workspaces/queries";

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { workspace, role } = useWorkspaceContext();
  const canManage = role === "owner" || role === "admin";
  const isOwner = role === "owner";
  const update = useUpdateWorkspace(workspace.id);
  const remove = useDeleteWorkspace(workspace.id);

  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description ?? "");
  const [confirming, setConfirming] = useState(false);
  const [confirmName, setConfirmName] = useState("");

  const dirty = name.trim() !== workspace.name || description !== (workspace.description ?? "");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || name.trim().length < 2) return;
    try {
      await update.mutateAsync({ name: name.trim(), description: description.trim() || null });
      toast.success(t("app.settings.saved"));
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  async function destroy() {
    try {
      await remove.mutateAsync();
      toast.success(t("app.settings.deleted"));
      navigate("/app");
    } catch {
      toast.error(t("app.errors.actionFailed"));
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">{t("app.settings.title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("app.settings.subtitle")}</p>
      </div>

      <Card className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-ink">{t("app.settings.general")}</h3>
        {canManage ? (
          <form className="space-y-4" onSubmit={save}>
            <div className="space-y-1.5">
              <Label htmlFor="workspace-name">{t("app.settings.name")}</Label>
              <Input
                id="workspace-name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="workspace-description">{t("app.settings.description")}</Label>
              <Textarea
                id="workspace-description"
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-ink-muted">
                {t("app.settings.slug")}: <code className="text-ink-soft">{workspace.slug}</code>
              </p>
              <Button type="submit" disabled={!dirty || !name.trim() || update.isPending}>
                {update.isPending ? t("app.common.saving") : t("app.common.save")}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-ink-muted">{t("app.settings.readOnly")}</p>
        )}
      </Card>

      <Card>
        <PlanCard workspaceId={workspace.id} canManage={isOwner} />
      </Card>

      {isOwner ? (
        <Card className="space-y-3 border-rose-200 bg-rose-50/40">
          <h3 className="font-display text-lg font-semibold text-rose-700">{t("app.settings.danger")}</h3>
          <p className="text-sm text-ink-soft">{t("app.settings.deleteBody")}</p>
          <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden="true" />
            {t("app.settings.delete")}
          </Button>
        </Card>
      ) : null}

      <Dialog
        open={confirming}
        onClose={() => {
          setConfirming(false);
          setConfirmName("");
        }}
        title={t("app.settings.delete")}
        description={t("app.settings.deleteConfirm", { name: workspace.name })}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
                setConfirmName("");
              }}
            >
              {t("app.common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={confirmName !== workspace.name || remove.isPending}
              onClick={destroy}
            >
              {remove.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("app.common.deleting")}
                </>
              ) : (
                t("app.common.confirmDelete")
              )}
            </Button>
          </div>
        }
      >
        <div className="space-y-1.5">
          <Label htmlFor="confirm-name">{t("app.settings.typeToConfirm", { name: workspace.name })}</Label>
          <Input
            id="confirm-name"
            value={confirmName}
            onChange={(event) => setConfirmName(event.target.value)}
            autoComplete="off"
          />
        </div>
      </Dialog>
    </div>
  );
}
