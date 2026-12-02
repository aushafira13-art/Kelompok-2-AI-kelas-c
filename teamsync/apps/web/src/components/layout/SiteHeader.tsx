import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EARLY_ACCESS_FORM_URL } from "@/lib/links";

const LINKS = [
  { to: "/features", key: "common.nav.features" },
  { to: "/pricing", key: "common.nav.pricing" },
  { to: "/faq", key: "common.nav.faq" },
] as const;

export function SiteHeader() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const closeMenu = () => setOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label={t("common.nav.features")} className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive ? "bg-primary-100 text-primary-700" : "text-ink-soft hover:bg-primary-50 hover:text-ink",
                )
              }
            >
              {t(link.key)}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <LanguageSwitcher />
          <Link to="/login">
            <Button variant="ghost" size="sm">
              {t("common.nav.signIn")}
            </Button>
          </Link>
          <a href={EARLY_ACCESS_FORM_URL} target="_blank" rel="noopener noreferrer">
            <Button size="sm">{t("common.nav.getStarted")}</Button>
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? t("common.nav.closeMenu") : t("common.nav.openMenu")}
          className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink md:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open ? (
        <div id="mobile-nav" className="border-t border-line bg-canvas md:hidden">
          <div className="container-page flex flex-col gap-2 py-4">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={closeMenu}
                className={({ isActive }) =>
                  cn(
                    "rounded-xl px-3 py-3.5 text-sm font-medium",
                    isActive ? "bg-primary-100 text-primary-700" : "text-ink-soft",
                  )
                }
              >
                {t(link.key)}
              </NavLink>
            ))}
            <div className="mt-2 flex items-center justify-between gap-3">
              <LanguageSwitcher />
              <Link to="/login" onClick={closeMenu} className="text-sm font-semibold text-ink-soft">
                {t("common.nav.signIn")}
              </Link>
            </div>
            <a
              href={EARLY_ACCESS_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeMenu}
              className="mt-2"
            >
              <Button className="w-full">{t("common.nav.getStarted")}</Button>
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
