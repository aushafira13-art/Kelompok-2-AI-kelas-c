import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/**
 * Keeps the document title and description in sync with the active page and
 * language. Metadata is re-applied on language change.
 */
export function PageMeta({ titleKey, descriptionKey }: { titleKey: string; descriptionKey?: string }) {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    document.title = t(titleKey);
    if (descriptionKey) {
      const description = document.querySelector('meta[name="description"]');
      if (description) description.setAttribute("content", t(descriptionKey));
    }
  }, [t, titleKey, descriptionKey, i18n.language]);

  return null;
}
