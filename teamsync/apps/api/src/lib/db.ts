import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../env";

const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

/** Request-scoped client: carries the caller's JWT, so every query runs under RLS. */
export function userClient(env: Env, token: string): SupabaseClient {
  return createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
    ...options,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Service role: bypasses RLS. Only for auth admin calls and verified webhooks. */
export function adminClient(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, options);
}

export function missingConfig(env: Env): string[] {
  const required = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
  return required.filter((key) => !env[key]);
}
