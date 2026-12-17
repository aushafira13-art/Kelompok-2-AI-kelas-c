import type { AuthError } from "@supabase/supabase-js";
import type { TFunction } from "i18next";

/** Supabase auth errors → localized, non-leaky messages. */
export function authErrorMessage(error: AuthError | null, t: TFunction): string {
  if (!error) return t("auth.errors.generic");

  const message = error.message.toLowerCase();
  if (message.includes("invalid login credentials")) return t("auth.errors.invalidCredentials");
  if (message.includes("already registered") || message.includes("already exists")) {
    return t("auth.errors.emailInUse");
  }
  if (message.includes("password should be") || message.includes("weak password")) {
    return t("auth.errors.weakPassword");
  }
  if (message.includes("email not confirmed")) return t("auth.errors.emailNotConfirmed");
  if (error.name === "AuthRetryableFetchError" || message.includes("fetch")) {
    return t("auth.errors.network");
  }
  return t("auth.errors.generic");
}
