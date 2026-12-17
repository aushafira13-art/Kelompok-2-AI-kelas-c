import { isSupabaseConfigured } from "@/lib/env";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";

export function ConfigNotice() {
  const { t } = useTranslation();
  if (isSupabaseConfigured) return null;

  return (
    <div className="mb-6 flex gap-3 rounded-2xl border border-peach bg-peach-soft p-4">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold text-amber-900">{t("auth.configNotice.title")}</p>
        <p className="mt-1 text-xs leading-relaxed text-amber-900/80">{t("auth.configNotice.body")}</p>
      </div>
    </div>
  );
}
