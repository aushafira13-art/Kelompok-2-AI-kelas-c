import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Returns null when the project has no Supabase credentials — callers must degrade, not fake. */
export function getSupabaseClient(): SupabaseClient | null {
  if (client) return client;

  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "teamsync.auth",
    },
  });
  return client;
}

export type Profile = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  locale: "en" | "id";
  timezone: string;
  created_at: string;
  updated_at: string;
};
