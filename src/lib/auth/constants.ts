export const SESSION_COOKIE_NAME = "savemoney_session";

/** Prefix route yang wajib login (dipakai proxy untuk cek optimistis). */
export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/onboarding",
  "/transactions",
  "/split-bill",
  "/utang-piutang",
  "/usaha",
  "/anggaran-acara",
  "/belajar",
  "/cek-bodong",
  "/chatbot",
  "/pengaturan",
] as const;

export const AUTH_PATHS = ["/login", "/register"] as const;
