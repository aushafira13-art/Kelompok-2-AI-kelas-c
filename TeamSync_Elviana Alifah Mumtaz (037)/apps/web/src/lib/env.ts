const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? "";

/**
 * Auth and data features are only enabled when the Supabase project is
 * configured. The UI reads this flag instead of pretending to work offline.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  apiBaseUrl,
} as const;
