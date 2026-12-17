import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiFetch,
  type Invitation,
  type WorkspaceMember,
  type WorkspaceMetrics,
  type WorkspaceSummary,
} from "@/lib/api";

export type WorkspaceDetail = {
  workspace: WorkspaceSummary & { description: string | null };
  members: WorkspaceMember[];
};

export function useWorkspaces() {
  return useQuery({
    queryKey: ["workspaces"],
    queryFn: () => apiFetch<{ workspaces: WorkspaceSummary[] }>("/api/workspaces"),
  });
}

export function useWorkspace(workspaceId: string) {
  return useQuery({
    queryKey: ["workspace", workspaceId],
    queryFn: () => apiFetch<WorkspaceDetail>(`/api/workspaces/${workspaceId}`),
    enabled: Boolean(workspaceId),
  });
}

export function useWorkspaceMetrics(workspaceId: string) {
  return useQuery({
    queryKey: ["workspace", workspaceId, "metrics"],
    queryFn: () => apiFetch<{ metrics: WorkspaceMetrics }>(`/api/workspaces/${workspaceId}/metrics`),
    enabled: Boolean(workspaceId),
  });
}

export function useInvitations(workspaceId: string) {
  return useQuery({
    queryKey: ["workspace", workspaceId, "invitations"],
    queryFn: () => apiFetch<{ invitations: Invitation[] }>(`/api/workspaces/${workspaceId}/invitations`),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; description?: string }) =>
      apiFetch<{ workspace: WorkspaceSummary }>("/api/workspaces", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}

export function useUpdateMemberRole(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: "admin" | "member" }) =>
      apiFetch(`/api/workspaces/${workspaceId}/members/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
    },
  });
}

export function useRemoveMember(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiFetch<void>(`/api/workspaces/${workspaceId}/members/${userId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
    },
  });
}

export function useUpdateWorkspace(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name?: string; description?: string | null }) =>
      apiFetch(`/api/workspaces/${workspaceId}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}

export function useDeleteWorkspace(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>(`/api/workspaces/${workspaceId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}

export function useInviteMember(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; role: "admin" | "member" }) =>
      apiFetch<{ invitation: Invitation; inviteUrl: string }>(`/api/workspaces/${workspaceId}/invitations`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "invitations"] });
    },
  });
}
