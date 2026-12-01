import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Loader2, Mail, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/features/auth/auth-context";
import { useWorkspaceContext } from "@/features/workspaces/context";
import {
  useInvitations,
  useInviteMember,
  useRemoveMember,
  useUpdateMemberRole,
} from "@/features/workspaces/queries";
import type { Invitation, WorkspaceMember } from "@/lib/api";

export function MembersPage() {
  const { t } = useTranslation();
  const { workspace, members, role } = useWorkspaceContext();
  const { session } = useAuth();
  const canManage = role === "owner" || role === "admin";
  const isOwner = role === "owner";

  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);
  const updateRole = useUpdateMemberRole(workspace.id);
  const removeMember = useRemoveMember(workspace.id);
  const { data: invitationsData, isLoading: invitationsLoading } = useInvitations(workspace.id);
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  async function changeRole(member: WorkspaceMember, nextRole: "admin" | "member") {
    try {
      await updateRole.mutateAsync({ userId: member.user_id, role: nextRole });
      toast.success(t("app.members.roleUpdated"));
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    try {
      await removeMember.mutateAsync(removing.user_id);
      toast.success(t("app.members.removed"));
      setRemoving(null);
    } catch {
      toast.error(t("app.errors.actionFailed"));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">{t("app.members.title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("app.members.subtitle")}</p>
        </div>
        {canManage ? (
          <Button size="sm" onClick={() => setInviting(true)}>
            <UserPlus className="size-4" aria-hidden="true" />
            {t("app.members.invite")}
          </Button>
        ) : null}
      </div>

      <Card className="divide-y divide-line/70 p-0">
        {members.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-muted">{t("app.members.empty")}</p>
        ) : (
          <ul className="divide-y divide-line/70">
            {members.map((member) => {
              const name = member.profile?.full_name ?? member.user_id.slice(0, 8);
              const isSelf = member.user_id === session?.user.id;
              return (
                <li key={member.user_id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Avatar name={name} src={member.profile?.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {name}
                      {isSelf ? <span className="ml-2 text-xs font-normal text-ink-muted">({t("app.members.you")})</span> : null}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {new Date(member.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </p>
                  </div>

                  {canManage && !isSelf && member.role !== "owner" ? (
                    <Select
                      className="h-9 w-auto min-w-28 text-xs"
                      aria-label={t("app.members.changeRole")}
                      value={member.role}
                      onChange={(event) => changeRole(member, event.target.value as "admin" | "member")}
                      disabled={updateRole.isPending}
                    >
                      <option value="member">{t("app.roles.member")}</option>
                      <option value="admin">{t("app.roles.admin")}</option>
                    </Select>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">
                      {member.role === "owner" ? <ShieldCheck className="size-3.5" aria-hidden="true" /> : null}
                      {t(`app.roles.${member.role}`)}
                    </span>
                  )}

                  {isOwner && !isSelf ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("app.members.remove")}
                      onClick={() => setRemoving(member)}
                    >
                      <Trash2 className="size-4 text-rose-500" aria-hidden="true" />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <section className="space-y-3">
        <h3 className="font-display text-lg font-semibold text-ink">{t("app.members.pending")}</h3>
        {invitationsLoading ? (
          <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t("app.actions.loading")}
          </p>
        ) : (invitationsData?.invitations.length ?? 0) === 0 ? (
          <EmptyState icon={<Mail className="size-5" aria-hidden="true" />} title={t("app.overview.invite.empty")} />
        ) : (
          <ul className="space-y-2">
            {invitationsData?.invitations.map((invitation: Invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{invitation.email}</p>
                  <p className="text-xs text-ink-muted">
                    {t(`app.roles.${invitation.role}`)} ·{" "}
                    {new Date(invitation.expires_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
                  </p>
                </div>
                <span className="rounded-full bg-peach-soft px-2.5 py-1 text-xs font-semibold text-amber-700">
                  {invitation.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <InviteDialog
        open={inviting}
        workspaceId={workspace.id}
        onClose={() => setInviting(false)}
        onCreated={(link) => {
          setInviteLink(link);
          setInviting(false);
        }}
      />

      <Dialog
        open={Boolean(inviteLink)}
        onClose={() => setInviteLink(null)}
        title={t("app.members.invited")}
        description={t("app.overview.invite.success")}
      >
        <div className="flex items-center gap-2 rounded-2xl bg-canvas px-3 py-2">
          <code className="min-w-0 flex-1 truncate text-xs text-ink-soft">{inviteLink}</code>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (inviteLink) void navigator.clipboard.writeText(inviteLink);
              toast.success(t("app.actions.copied"));
            }}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            {t("app.actions.copy")}
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={t("app.members.removeTitle")}
        description={t("app.members.removeBody")}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              {t("app.common.cancel")}
            </Button>
            <Button variant="destructive" onClick={confirmRemove} disabled={removeMember.isPending}>
              {removeMember.isPending ? t("app.common.deleting") : t("app.common.confirmDelete")}
            </Button>
          </div>
        }
      >
        <p className="text-sm font-medium text-ink">{removing?.profile?.full_name ?? ""}</p>
      </Dialog>
    </div>
  );
}

function InviteDialog({
  open,
  workspaceId,
  onClose,
  onCreated,
}: {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
  onCreated: (link: string) => void;
}) {
  const { t } = useTranslation();
  const invite = useInviteMember(workspaceId);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    try {
      const result = await invite.mutateAsync({ email: email.trim(), role });
      setEmail("");
      setRole("member");
      onCreated(result.inviteUrl);
    } catch {
      toast.error(t("app.errors.saveFailed"));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("app.members.invite")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("app.common.cancel")}
          </Button>
          <Button type="submit" form="invite-form" disabled={!email.trim() || invite.isPending}>
            {invite.isPending ? t("app.common.saving") : t("app.members.send")}
          </Button>
        </div>
      }
    >
      <form id="invite-form" className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <Label htmlFor="invite-email">{t("app.members.email")}</Label>
          <Input
            id="invite-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-role">{t("app.members.role")}</Label>
          <Select id="invite-role" value={role} onChange={(event) => setRole(event.target.value as "admin" | "member")}>
            <option value="member">{t("app.roles.member")}</option>
            <option value="admin">{t("app.roles.admin")}</option>
          </Select>
        </div>
      </form>
    </Dialog>
  );
}
