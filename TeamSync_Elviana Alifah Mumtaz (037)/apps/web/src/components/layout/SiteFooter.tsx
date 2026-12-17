import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Logo } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";

export function SiteFooter() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  const columns = [
    {
      title: t("common.footer.product"),
      links: [
        { label: t("common.nav.features"), to: "/features" },
        { label: t("common.nav.pricing"), to: "/pricing" },
        { label: t("common.nav.faq"), to: "/faq" },
      ],
    },
    {
      title: t("common.footer.company"),
      links: [
        { label: t("common.footer.about"), to: "/features" },
        { label: t("common.footer.contact"), to: "/faq" },
      ],
    },
    {
      title: t("common.footer.legal"),
      links: [
        { label: t("common.footer.privacy"), to: "/faq" },
        { label: t("common.footer.terms"), to: "/faq" },
        { label: t("common.footer.security"), to: "/faq" },
      ],
    },
  ];

  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="flex flex-col gap-4">
            <Logo />
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted">
              {t("common.footer.blurb")}
            </p>
            <LanguageSwitcher className="self-start" />
          </div>
          {columns.map((column) => (
            <div key={column.title} className="flex flex-col gap-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">
                {column.title}
              </h3>
              <ul className="flex flex-col gap-2">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-sm text-ink-soft transition-colors hover:text-primary-600"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} TeamSync. {t("common.footer.rights")}
          </p>
          <p>{t("common.footer.builtFor")}</p>
        </div>
      </div>
    </footer>
  );
}
