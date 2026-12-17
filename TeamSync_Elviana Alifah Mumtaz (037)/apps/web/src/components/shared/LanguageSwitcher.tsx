import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from "@/lib/i18n";

const LABELS: Record<SupportedLanguage, string> = {
  en: "EN",
  id: "ID",
};

export function LanguageSwitcher({ className }: { className?: string }) {
  const { i18n, t } = useTranslation();
  const current = normalizeLanguage(i18n.language);

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1",
        className,
      )}
      role="group"
      aria-label={t("common.language.label")}
    >
      <Globe aria-hidden="true" className="ml-1.5 size-3.5 text-ink-muted" />
      {SUPPORTED_LANGUAGES.map((language) => {
        const active = current === language;
        return (
          <button
            key={language}
            type="button"
            onClick={() => void i18n.changeLanguage(language)}
            aria-pressed={active}
            title={t(`common.language.${language}`)}
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
              active ? "bg-primary-500 text-white" : "text-ink-muted hover:text-ink",
            )}
          >
            {LABELS[language]}
          </button>
        );
      })}
    </div>
  );
}
