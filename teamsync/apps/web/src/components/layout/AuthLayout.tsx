import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const points = t("auth.aside.points", { returnObjects: true }) as string[];

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-ink p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-primary-500/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 size-80 rounded-full bg-mint/20 blur-3xl"
        />
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2.5 text-white">
            <span className="grid size-9 place-items-center rounded-[10px] bg-primary-500 font-display text-sm font-extrabold">
              TS
            </span>
            <span className="font-display text-lg font-extrabold">TeamSync</span>
          </Link>
          <p className="mt-16 max-w-sm font-display text-3xl font-extrabold leading-tight text-white">
            {t("common.tagline")}
          </p>
          <ul className="mt-8 flex flex-col gap-3">
            {points.map((point) => (
              <li key={point} className="flex items-center gap-3 text-sm text-white/75">
                <span className="grid size-5 place-items-center rounded-full bg-mint/20">
                  <Check className="size-3 text-mint" aria-hidden="true" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <figure className="relative rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
          <blockquote className="text-sm leading-relaxed text-white/85">
            “{t("auth.aside.quote")}”
          </blockquote>
          <figcaption className="mt-3 text-xs font-medium text-white/55">{t("auth.aside.author")}</figcaption>
        </figure>
      </aside>

      <main className="flex flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link
            to="/"
            aria-label={t("common.actions.backHome")}
            className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t("common.actions.backHome")}</span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <div className="lg:hidden">
              <Logo />
            </div>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="w-full max-w-md">
            <h1 className="text-3xl font-extrabold leading-tight">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{subtitle}</p>
            <div className="mt-8">{children}</div>
            {footer ? <div className="mt-6 text-center text-sm text-ink-muted">{footer}</div> : null}
          </div>
        </div>
      </main>
    </div>
  );
}
