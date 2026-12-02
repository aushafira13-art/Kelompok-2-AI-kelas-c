import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, BarChart3, CalendarClock, CalendarDays, Check, FolderKanban, ListChecks, Sparkles } from "lucide-react";
import { PageMeta } from "@/components/shared/PageMeta";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EARLY_ACCESS_FORM_URL } from "@/lib/links";

const ICONS = [FolderKanban, ListChecks, CalendarClock, CalendarDays, Sparkles, BarChart3];

function Preview({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="flex flex-col gap-3">
        {[
          { width: "w-3/4", progress: "w-2/3", tone: "bg-primary-400" },
          { width: "w-1/2", progress: "w-1/3", tone: "bg-mint" },
          { width: "w-2/3", progress: "w-1/6", tone: "bg-peach" },
        ].map((row, i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex items-center justify-between">
              <span className={`block h-2 rounded-full bg-ink/15 ${row.width}`} />
              <span className="size-5 rounded-full bg-lavender/40" />
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <span className={`block h-full rounded-full ${row.tone} ${row.progress}`} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="grid grid-cols-4 gap-2">
        {["bg-primary-100", "bg-peach-soft", "bg-lavender-soft", "bg-mint-soft"].map((tone, col) => (
          <div key={col} className="rounded-xl bg-surface/70 p-2">
            <span className="block h-1.5 w-6 rounded-full bg-ink/15" />
            <div className={`mt-2 h-10 rounded-lg ${tone}`} />
            {col % 2 === 0 ? <div className={`mt-2 h-8 rounded-lg ${tone}`} /> : null}
          </div>
        ))}
      </div>
    );
  }
  if (index === 2) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          {["09:00", "10:00", "13:00", "15:00"].map((slot, i) => (
            <span
              key={slot}
              className={`flex-1 rounded-lg py-2 text-center text-[11px] font-semibold ${
                i === 2 ? "bg-primary-500 text-white" : "bg-surface text-ink-muted"
              }`}
            >
              {slot}
            </span>
          ))}
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <span className="block h-2 w-24 rounded-full bg-ink/15" />
            <span className="rounded-full bg-mint-soft px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              4 / 4
            </span>
          </div>
          <div className="mt-3 flex -space-x-2">
            {["bg-lavender", "bg-mint", "bg-peach", "bg-primary-300"].map((tone) => (
              <span key={tone} className={`size-6 rounded-full border-2 border-surface ${tone}`} />
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (index === 3) {
    return (
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 28 }).map((_, day) => (
          <span
            key={day}
            className={`aspect-square rounded-md ${
              day === 9 || day === 18
                ? "bg-primary-500"
                : day === 12
                  ? "bg-mint"
                  : day === 23
                    ? "bg-peach"
                    : "bg-surface"
            }`}
          />
        ))}
      </div>
    );
  }
  if (index === 4) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="rounded-2xl border border-line bg-surface p-3">
          <span className="block h-1.5 w-full rounded-full bg-line" />
          <span className="mt-1.5 block h-1.5 w-4/5 rounded-full bg-line" />
          <div className="mt-3 flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-primary-500 text-white">
              <Sparkles className="size-3" aria-hidden="true" />
            </span>
            <span className="block h-1.5 w-10 rounded-full bg-line" />
          </div>
        </div>
        {[
          { tone: "bg-peach-soft text-amber-800" },
          { tone: "bg-mint-soft text-emerald-700" },
          { tone: "bg-lavender-soft text-primary-700" },
        ].map((row, i) => (
          <div key={i} className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2.5">
            <span className={`size-2 rounded-full ${row.tone.split(" ")[0]}`} aria-hidden="true" />
            <span className="block h-1.5 flex-1 rounded-full bg-line" />
            <span className="text-[10px] font-semibold text-ink-muted">{2 + i * 3}h</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        {[38, 62, 45, 78, 56, 88].map((height, i) => (
          <span
            key={i}
            style={{ height: `${height}px` }}
            className={`flex-1 rounded-t-lg ${i === 5 ? "bg-primary-500" : "bg-primary-200"}`}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
        <BarChart3 className="size-4 text-primary-600" aria-hidden="true" />
        <span className="h-1.5 flex-1 rounded-full bg-line" />
        <span className="text-sm font-extrabold text-ink">86%</span>
      </div>
    </div>
  );
}


export function FeaturesPage() {
  const { t } = useTranslation();
  const sections = t("featuresPage.sections", { returnObjects: true }) as {
    title: string;
    description: string;
    bullets: string[];
  }[];
  const moreItems = t("featuresPage.more.items", { returnObjects: true }) as string[];

  return (
    <>
      <PageMeta titleKey="featuresPage.meta.title" />

      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-mint/25 blur-3xl"
        />
        <div className="container-page relative py-16 text-center lg:py-20">
          <Badge variant="lavender" className="mb-5">
            {t("featuresPage.hero.eyebrow")}
          </Badge>
          <h1 className="text-balance-pretty mx-auto max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">
            {t("featuresPage.hero.title")}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {t("featuresPage.hero.subtitle")}
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-page flex flex-col gap-6">
          {sections.map((section, index) => {
            const Icon = ICONS[index] ?? Sparkles;
            const reversed = index % 2 === 1;
            return (
              <article
                key={section.title}
                className={`grid gap-8 rounded-[2rem] border border-line bg-surface p-6 shadow-soft sm:p-10 lg:grid-cols-2 lg:items-center ${
                  reversed ? "lg:[&>*:first-child]:order-2" : ""
                }`}
              >
                <div>
                  <span className="grid size-12 place-items-center rounded-2xl bg-primary-100 text-primary-700">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h2 className="mt-5 text-2xl font-extrabold leading-tight">{section.title}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                    {section.description}
                  </p>
                  <ul className="mt-5 flex flex-col gap-2">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5 text-sm text-ink-soft">
                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-mint-soft">
                          <Check className="size-3 text-emerald-700" aria-hidden="true" />
                        </span>
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex min-h-64 flex-col justify-center rounded-3xl bg-canvas p-5 sm:p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="size-2 rounded-full bg-primary-400" />
                    <span className="size-2 rounded-full bg-peach" />
                    <span className="size-2 rounded-full bg-mint" />
                  </div>
                  <Preview index={index} />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-line bg-surface py-16 lg:py-20">
        <div className="container-page">
          <SectionHeading title={t("featuresPage.more.title")} />
          <ul className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2">
            {moreItems.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-2xl border border-line bg-canvas/60 px-4 py-3 text-sm text-ink-soft"
              >
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={EARLY_ACCESS_FORM_URL} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="w-full sm:w-auto">
                {t("common.actions.startFree")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </a>
            <Link to="/pricing">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">
                {t("common.nav.pricing")}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
