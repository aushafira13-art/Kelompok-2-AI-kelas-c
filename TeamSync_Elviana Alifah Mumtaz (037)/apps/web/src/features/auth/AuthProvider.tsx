import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Session } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import { getSupabaseClient, type Profile } from "@/lib/supabase";
import { AuthContext, type AuthContextValue } from "./auth-context";
import { authErrorMessage } from "./auth-errors";

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => data.subscription.unsubscribe();
  }, [supabase]);

  const { data: profile = null } = useQuery<Profile | null>({
    queryKey: ["profile", session?.user.id],
    enabled: Boolean(supabase && session),
    queryFn: async () => {
      if (!supabase || !session) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
      return (data as Profile | null) ?? null;
    },
  });

  const signIn = useCallback<AuthContextValue["signIn"]>(
    async (email, password) => {
      if (!supabase) return { error: t("auth.configNotice.title") };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error ? authErrorMessage(error, t) : null };
    },
    [supabase, t],
  );

  const signUp = useCallback<AuthContextValue["signUp"]>(
    async ({ name, email, password, locale }) => {
      if (!supabase) return { error: t("auth.configNotice.title") };
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name, locale },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) return { error: authErrorMessage(error, t) };
      return { error: null, needsConfirmation: !data.session };
    },
    [supabase, t],
  );

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, [supabase]);

  const resetPassword = useCallback<AuthContextValue["resetPassword"]>(
    async (email) => {
      if (!supabase) return { error: t("auth.configNotice.title") };
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return { error: error ? authErrorMessage(error, t) : null };
    },
    [supabase, t],
  );

  const updatePassword = useCallback<AuthContextValue["updatePassword"]>(
    async (password) => {
      if (!supabase) return { error: t("auth.configNotice.title") };
      const { error } = await supabase.auth.updateUser({ password });
      return { error: error ? authErrorMessage(error, t) : null };
    },
    [supabase, t],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: Boolean(supabase),
      loading,
      session,
      profile,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
    }),
    [supabase, loading, session, profile, signIn, signUp, signOut, resetPassword, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
