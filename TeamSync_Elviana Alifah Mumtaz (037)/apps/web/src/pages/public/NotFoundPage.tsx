import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Compass } from "lucide-react";
import { PageMeta } from "@/components/shared/PageMeta";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageMeta titleKey="notFound.title" />
      <section className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
        <span className="grid size-14 place-items-center rounded-3xl bg-primary-100 text-primary-600">
          <Compass className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-6 font-display text-5xl font-extrabold text-primary-500">404</p>
        <h1 className="mt-3 max-w-md text-2xl font-extrabold leading-tight">{t("notFound.title")}</h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-muted">{t("notFound.subtitle")}</p>
        <Link to="/" className="mt-8">
          <Button size="lg">{t("notFound.cta")}</Button>
        </Link>
      </section>
    </>
  );
}
