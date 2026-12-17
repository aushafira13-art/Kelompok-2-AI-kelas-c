export interface Env {
  ENVIRONMENT: "development" | "production";
  APP_ORIGIN: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  AI_PROVIDER?: string;
  AI_API_KEY?: string;
  AI_MODEL?: string;
  AI_BASE_URL?: string;
  MIDTRANS_SERVER_KEY?: string;
  MIDTRANS_CLIENT_KEY?: string;
  MIDTRANS_IS_PRODUCTION?: string;
}

export type AppUser = { id: string; email: string | null };

export type AppEnv = {
  Bindings: Env;
  Variables: {
    user: AppUser;
    token: string;
    db: import("@supabase/supabase-js").SupabaseClient;
  };
};
