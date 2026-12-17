import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CalendarDays,
  Check,
  FolderKanban,
  ListChecks,
  Sparkles,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { PageMeta } from "@/components/shared/PageMeta";
import { EARLY_ACCESS_FORM_URL } from "@/lib/links";

const FEATURE_ICONS = [FolderKanban, ListChecks, CalendarClock, CalendarDays, Sparkles, BarChart3];

function HeroPreview() {
  const { t } = useTranslation();
  const columns = [
    { key: "columnTodo", tone: "bg-primary-50", dot: "bg-primary-400", tasks: ["taskResearch", "taskDeck"] },
    { key: "columnProgress", tone: "bg-peach-soft", dot: "bg-amber-400", tasks: ["taskWireframe"] },
    { key: "columnReview", tone: "bg-lavender-soft", dot: "bg-lavender", tasks: ["taskApi"] },
    { key: "columnDone", tone: "bg-mint-soft", dot: "bg-emerald-400", tasks: ["taskReport"] },
  ] as const;

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-primary-200/60 via-lavender/30 to-mint/40 blur-2xl"
      />
      <div className="rounded-[1.75rem] border border-line bg-surface p-4 shadow-lift sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-sm font-bold text-ink">{t("landing.hero.preview.workspace")}</p>
            <p className="text-xs text-ink-muted">{t("landing.hero.preview.members")}</p>
          </div>
          <div className="flex -space-x-2">
            {["#7779E8", "#A9DDD0", "#FFE2A8", "#B5A4F4"].map((color, index) => (
              <span
                key={color}
                className="grid size-7 place-items-center rounded-full border-2 border-surface text-[10px] font-bold text-white"
                style={{ backgroundColor: color }}
              >
                {["A", "R", "D", "S"][index]}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-canvas px-3 py-2.5">
          <span className="text-[11px] font-semibold text-ink-soft">
            {t("landing.hero.preview.progressLabel")}
          </span>
          <span className="text-[11px] font-bold text-primary-700">
            {t("landing.hero.preview.progressValue")}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-primary-100">
          <div className="h-full w-[68%] rounded-full bg-primary-500" />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {columns.map((column) => (
            <div key={column.key} className="rounded-2xl border border-line/80 bg-canvas/60 p-2">
              <div className="mb-2 flex items-center gap-1.5 px-1">
                <span className={`size-1.5 rounded-full ${column.dot}`} />
                <span className="truncate text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                  {t(`landing.hero.preview.${column.key}`)}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {column.tasks.map((task, index) => (
                  <div
                    key={task}
                    className={`rounded-xl border border-line bg-surface px-2 py-2 shadow-[0_1px_2px_rgba(37,39,67,0.04)] ${
                      column.tone
                    }`}
                  >
                    <p className="text-[10px] font-semibold leading-snug text-ink">
                      {t(`landing.hero.preview.${task}`)}
                    </p>
                    {index === 0 ? (
                      <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-medium text-ink-muted">
                        <CalendarDays className="size-2.5" />
                        {t("landing.hero.preview.dueTomorrow")}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute -bottom-7 left-5 hidden items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-lift sm:flex animate-float">
        <span className="grid size-8 place-items-center rounded-xl bg-lavender-soft">
          <Sparkles className="size-4 text-primary-600" />
        </span>
        <span className="text-xs font-semibold text-ink">{t("landing.hero.preview.aiBadge")}</span>
      </div>

    </div>
  );
}

export function LandingPage() {
  const { t } = useTranslation();
  const problemItems = t("landing.problem.items", { returnObjects: true }) as {
    title: string;
    description: string;
  }[];
  const solutionItems = t("landing.solution.items", { returnObjects: true }) as {
    title: string;
    description: string;
  }[];
  const features = t("landing.features.items", { returnObjects: true }) as {
    title: string;
    description: string;
  }[];
  const aiSteps = t("landing.ai.steps", { returnObjects: true }) as string[];
  const stats = t("landing.stats.items", { returnObjects: true }) as { value: string; label: string }[];

  return (
    <>
      <PageMeta titleKey="landing.meta.title" />

      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-10 size-72 rounded-full bg-lavender/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-40 size-80 rounded-full bg-mint/25 blur-3xl"
        />
        <div className="container-page relative grid items-center gap-14 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div className="flex flex-col items-start gap-6">
            <Badge variant="outline" className="gap-2 bg-surface">
              <Star className="size-3.5 fill-peach text-amber-500" aria-hidden="true" />
              {t("landing.hero.badge")}
            </Badge>
            <h1 className="text-balance-pretty max-w-xl text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-6xl">
              {t("landing.hero.title")}
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-ink-muted sm:text-lg">
              {t("landing.hero.subtitle")}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <a href={EARLY_ACCESS_FORM_URL} target="_blank" rel="noopener noreferrer">
                <Button size="lg" className="w-full sm:w-auto">
                  {t("landing.hero.ctaPrimary")}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </a>
              <Link to="/features">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  {t("landing.hero.ctaSecondary")}
                </Button>
              </Link>
            </div>
            <p className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Check className="size-3.5 text-emerald-600" aria-hidden="true" />
              {t("landing.hero.note")}
            </p>
          </div>
          <HeroPreview />
        </div>
      </section>

      <section className="border-y border-line bg-surface py-16 lg:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow={t("landing.problem.eyebrow")}
            title={t("landing.problem.title")}
            subtitle={t("landing.problem.subtitle")}
          />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {problemItems.map((item) => (
              <div key={item.title} className="rounded-3xl border border-line bg-canvas/70 p-6">
                <span className="mb-4 block h-1 w-10 rounded-full bg-peach" aria-hidden="true" />
                <h3 className="text-base font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <SectionHeading
            align="left"
            eyebrow={t("landing.solution.eyebrow")}
            title={t("landing.solution.title")}
            subtitle={t("landing.solution.subtitle")}
          />
          <div className="flex flex-col gap-3">
            {solutionItems.map((item, index) => (
              <div
                key={item.title}
                className="flex gap-4 rounded-3xl border border-line bg-surface p-5 shadow-soft"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-100 font-display text-sm font-extrabold text-primary-700">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-base font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="border-y border-line bg-surface py-16 lg:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow={t("landing.features.eyebrow")}
            title={t("landing.features.title")}
            subtitle={t("landing.features.subtitle")}
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = FEATURE_ICONS[index] ?? Sparkles;
              const tones = [
                "bg-primary-100 text-primary-700",
                "bg-mint-soft text-emerald-700",
                "bg-peach-soft text-amber-700",
                "bg-lavender-soft text-violet-700",
                "bg-primary-50 text-primary-600",
                "bg-canvas text-ink-soft",
              ];
              return (
                <article
                  key={feature.title}
                  className="card-hover rounded-3xl border border-line bg-surface p-6 shadow-soft"
                >
                  <span className={`grid size-11 place-items-center rounded-2xl ${tones[index % tones.length]}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-bold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{feature.description}</p>
                </article>
              );
            })}
          </div>
          <div className="mt-10 flex justify-center">
            <Link to="/features">
              <Button variant="outline">
                {t("landing.features.cta")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              align="left"
              eyebrow={t("landing.ai.eyebrow")}
              title={t("landing.ai.title")}
              subtitle={t("landing.ai.subtitle")}
            />
            <ol className="mt-8 flex flex-col gap-3">
              {aiSteps.map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-mint-soft text-[11px] font-bold text-emerald-800">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-ink-soft">{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-8">
              <a href={EARLY_ACCESS_FORM_URL} target="_blank" rel="noopener noreferrer">
                <Button>
                  <Sparkles className="size-4" aria-hidden="true" />
                  {t("landing.ai.cta")}
                </Button>
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-5 shadow-lift sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              {t("landing.ai.mock.label")}
            </p>
            <p className="mt-2 rounded-2xl bg-canvas p-4 text-sm leading-relaxed text-ink-soft">
              {t("landing.ai.mock.input")}
            </p>
            <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              {t("landing.ai.mock.outputLabel")}
            </p>
            <ul className="mt-2 flex flex-col gap-2">
              {["task1", "task2", "task3", "task4"].map((key) => (
                <li
                  key={key}
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5"
                >
                  <span className="grid size-5 place-items-center rounded-md border border-primary-200 bg-primary-50">
                    <Check className="size-3 text-primary-600" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium text-ink">{t(`landing.ai.mock.${key}`)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-500 px-4 py-2 text-xs font-semibold text-white">
                {t("landing.ai.mock.confirm")}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-ink py-16 text-white lg:py-20">
        <div className="container-page">
          <h2 className="max-w-xl text-2xl font-extrabold leading-tight text-white sm:text-3xl">
            {t("landing.stats.title")}
          </h2>
          <div className="mt-10 grid grid-cols-2 gap-8 lg:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-4xl font-extrabold text-peach">{stat.value}</p>
                <p className="mt-2 max-w-[12rem] text-sm leading-relaxed text-white/70">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-[2rem] border border-primary-200 bg-gradient-to-br from-primary-100 via-lavender-soft to-mint-soft px-6 py-12 text-center sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-peach/50 blur-2xl"
            />
            <h2 className="text-balance-pretty mx-auto max-w-2xl text-3xl font-extrabold leading-tight sm:text-4xl">
              {t("landing.cta.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
              {t("landing.cta.subtitle")}
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <a href={EARLY_ACCESS_FORM_URL} target="_blank" rel="noopener noreferrer">
                <Button size="lg" className="w-full sm:w-auto">
                  {t("landing.cta.primary")}
                </Button>
              </a>
              <Link to="/pricing">
                <Button size="lg" variant="outline" className="w-full bg-white/70 sm:w-auto">
                  {t("landing.cta.secondary")}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
