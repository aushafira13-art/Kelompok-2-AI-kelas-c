import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiFetch,
  type AppNotification,
  type AvailabilitySlot,
  type Meeting,
  type Project,
  type ProjectStatus,
  type Task,
  type TaskComment,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/api";

// --------------------------------------------------------------- projects
export function useProjects(workspaceId: string, includeArchived = false) {
  return useQuery({
    queryKey: ["workspace", workspaceId, "projects", { includeArchived }],
    queryFn: () =>
      apiFetch<{ projects: Project[] }>(
        `/api/projects?workspace_id=${workspaceId}${includeArchived ? "&archived=true" : ""}`,
      ),
    enabled: Boolean(workspaceId),
  });
}

export type ProjectInput = {
  name: string;
  description?: string;
  status?: ProjectStatus;
  deadline?: string | null;
};

export function useCreateProject(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectInput) =>
      apiFetch<{ project: Project }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({ ...input, workspace_id: workspaceId }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "projects"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "metrics"] });
    },
  });
}

export function useUpdateProject(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: Partial<ProjectInput> & { id: string; archived?: boolean }) =>
      apiFetch<{ project: Project }>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "projects"] });
    },
  });
}

export function useDeleteProject(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/projects/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "projects"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "tasks"] });
    },
  });
}

// ------------------------------------------------------------------ tasks
export type TaskFilters = {
  projectId?: string;
  status?: TaskStatus;
  assigneeId?: string;
  search?: string;
};

export type ProjectMemberRow = {
  user_id: string;
  created_at: string;
  profile: { id: string; full_name: string; avatar_url: string | null } | null;
};

export function useProjectMembers(projectId: string) {
  return useQuery({
    queryKey: ["project", projectId, "members"],
    queryFn: () => apiFetch<{ members: ProjectMemberRow[] }>(`/api/projects/${projectId}/members`),
    enabled: Boolean(projectId),
  });
}

export function useSetProjectMembers(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userIds: string[]) =>
      apiFetch<{ user_ids: string[] }>(`/api/projects/${projectId}/members`, {
        method: "PUT",
        body: JSON.stringify({ user_ids: userIds }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["project", projectId, "members"] });
    },
  });
}

export function useTasks(workspaceId: string, filters: TaskFilters = {}) {
  const params = new URLSearchParams({ workspace_id: workspaceId });
  if (filters.projectId) params.set("project_id", filters.projectId);
  if (filters.status) params.set("status", filters.status);
  if (filters.assigneeId) params.set("assignee_id", filters.assigneeId);
  if (filters.search) params.set("q", filters.search);

  return useQuery({
    queryKey: ["workspace", workspaceId, "tasks", filters],
    queryFn: () => apiFetch<{ tasks: Task[] }>(`/api/tasks?${params.toString()}`),
    enabled: Boolean(workspaceId),
  });
}

export type TaskInput = {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee_id?: string | null;
  due_date?: string | null;
  estimated_hours?: number | null;
};

export function useCreateTask(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TaskInput) =>
      apiFetch<{ task: Task }>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({ ...input, workspace_id: workspaceId, project_id: projectId }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "projects"] });
    },
  });
}

export function useUpdateTask(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: Partial<TaskInput> & { id: string; position?: number }) =>
      apiFetch<{ task: Task }>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "projects"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "metrics"] });
    },
  });
}

export function useDeleteTask(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/tasks/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "projects"] });
    },
  });
}

// --------------------------------------------------------------- comments
export function useComments(taskId: string | null) {
  return useQuery({
    queryKey: ["task", taskId, "comments"],
    queryFn: () => apiFetch<{ comments: TaskComment[] }>(`/api/tasks/${taskId}/comments`),
    enabled: Boolean(taskId),
  });
}

export function useAddComment(taskId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      apiFetch<{ comment: TaskComment }>(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["task", taskId, "comments"] });
    },
  });
}

export function useDeleteComment(taskId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) =>
      apiFetch<void>(`/api/tasks/${taskId}/comments/${commentId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["task", taskId, "comments"] });
    },
  });
}

// --------------------------------------------------------------- meetings
export function useMeetings(workspaceId: string, range?: { from: string; to: string }) {
  const params = new URLSearchParams({ workspace_id: workspaceId });
  if (range) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  return useQuery({
    queryKey: ["workspace", workspaceId, "meetings", range ?? null],
    queryFn: () => apiFetch<{ meetings: Meeting[] }>(`/api/meetings?${params.toString()}`),
    enabled: Boolean(workspaceId),
  });
}

export type MeetingInput = {
  title: string;
  description?: string;
  starts_at: string;
  ends_at: string;
  location?: string;
  project_id?: string | null;
  status?: Meeting["status"];
};

export function useCreateMeeting(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MeetingInput) =>
      apiFetch<{ meeting: Meeting }>("/api/meetings", {
        method: "POST",
        body: JSON.stringify({ ...input, workspace_id: workspaceId }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "meetings"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "metrics"] });
    },
  });
}

export function useUpdateMeeting(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: Partial<MeetingInput> & { id: string }) =>
      apiFetch<{ meeting: Meeting }>(`/api/meetings/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "meetings"] });
    },
  });
}

export function useDeleteMeeting(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/meetings/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "meetings"] });
    },
  });
}

export function useAvailability(meetingId: string | null) {
  return useQuery({
    queryKey: ["meeting", meetingId, "availability"],
    queryFn: () => apiFetch<{ availability: AvailabilitySlot[] }>(`/api/meetings/${meetingId}/availability`),
    enabled: Boolean(meetingId),
  });
}

export function useSaveAvailability(meetingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slots: Array<{ slot: string; available: boolean }>) =>
      apiFetch<{ availability: AvailabilitySlot[] }>(`/api/meetings/${meetingId}/availability`, {
        method: "PUT",
        body: JSON.stringify({ slots }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["meeting", meetingId, "availability"] });
    },
  });
}

// ---------------------------------------------------------- notifications
export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => apiFetch<{ notifications: AppNotification[]; unread: number }>("/api/notifications"),
    refetchInterval: 60_000,
  });
}

export function useMarkNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/notifications/${id}/read`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useMarkAllNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch("/api/notifications/read-all", { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
