import { getSupabaseClient } from "./supabase";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8787").replace(/\/$/, "");

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function authHeader(): Promise<Record<string, string>> {
  const supabase = getSupabaseClient();
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** JSON fetch against the Worker API, authenticated with the current Supabase session. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.body ? { "Content-Type": "application/json" } : {}),
    ...(await authHeader()),
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("network_error", "Cannot reach the TeamSync API.", 0);
  }

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; details?: unknown } }
    | null;

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.code ?? "request_failed",
      payload?.error?.message ?? response.statusText,
      response.status,
      payload?.error?.details,
    );
  }

  return payload as T;
}

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  plan: "free" | "pro" | "organization";
  owner_id: string;
  created_at: string;
  role: "owner" | "admin" | "member";
};

export type WorkspaceMember = {
  user_id: string;
  role: "owner" | "admin" | "member";
  created_at: string;
  profile: { id: string; full_name: string; avatar_url: string | null; locale: string } | null;
};

export type WorkspaceMetrics = {
  projects: number;
  active_projects: number;
  tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  members: number;
  upcoming_meetings: number;
};

export type Invitation = {
  id: string;
  email: string;
  role: "admin" | "member";
  status: string;
  expires_at: string;
  created_at: string;
};
