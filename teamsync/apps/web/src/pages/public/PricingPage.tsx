import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Info, Sparkles } from "lucide-react";
import { PageMeta } from "@/components/shared/PageMeta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AccordionItem } from "@/components/shared/Accordion";
import { cn } from "@/lib/utils";
import { EARLY_ACCESS_FORM_URL } from "@/lib/links";

type Billing = "monthly" | "yearly";
type TierId = "free" | "pro" | "organization";

const PRICES: Record<TierId, Record<Billing, number>> = {
  free: { monthly: 0, yearly: 0 },
  pro: { monthly: 29000, yearly: 23000 },
  organization: { monthly: 99000, yearly: 79000 },
};

const TIERS: TierId[] = ["free", "pro", "organization"];

function formatPrice(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PricingPage() {
  const { t } = useTranslation();
  const [billing, setBilling] = useState<Billing>("monthly");
  const rows = t("pricingPage.comparison.rows", { returnObjects: true }) as {
    label: string;
    free: string;
    pro: string;
    organization: string;
  }[];
  const billingFaq = t("pricingPage.faq.items", { returnObjects: true }) as { q: string; a: string }[];

  return (
    <>
      <PageMeta titleKey="pricingPage.meta.title" />

      <section className="border-b border-line bg-surface py-16 lg:py-20">
        <div className="container-page text-center">
          <Badge variant="mint" className="mb-5">
            {t("pricingPage.hero.eyebrow")}
          </Badge>
          <h1 className="text-balance-pretty mx-auto max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
            {t("pricingPage.hero.title")}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-muted">
            {t("pricingPage.hero.subtitle")}
          </p>

          <div
            className="mx-auto mt-8 inline-flex items-center gap-1 rounded-full border border-line bg-canvas p-1"
            role="group"
            aria-label={t("pricingPage.billing.monthly")}
          >
            {(["monthly", "yearly"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={billing === option}
                onClick={() => setBilling(option)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  billing === option ? "bg-surface text-ink shadow-soft" : "text-ink-muted hover:text-ink",
                )}
              >
                {t(`pricingPage.billing.${option}`)}
                {option === "yearly" ? (
                  <span className="ml-2 rounded-full bg-mint-soft px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {t("pricingPage.billing.save")}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="container-page">
          <div className="grid gap-5 lg:grid-cols-3">
            {TIERS.map((tier) => {
              const price = PRICES[tier][billing];
              const highlighted = tier === "pro";
              return (
                <article
                  key={tier}
                  className={cn(
                    "relative flex flex-col rounded-[2rem] border bg-surface p-7",
                    highlighted
                      ? "border-primary-300 shadow-lift lg:-translate-y-2"
                      : "border-line shadow-soft",
                  )}
                >
                  {highlighted ? (
                    <Badge className="absolute -top-3 left-7 bg-primary-500 text-white">
                      <Sparkles className="size-3" aria-hidden="true" />
                      {t("pricingPage.tiers.pro.badge")}
                    </Badge>
                  ) : null}
                  <h2 className="font-display text-lg font-extrabold">{t(`pricingPage.tiers.${tier}.name`)}</h2>
                  <p className="mt-1 text-sm text-ink-muted">{t(`pricingPage.tiers.${tier}.tagline`)}</p>
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-extrabold tracking-tight">
                      {price === 0 ? formatPrice(0) : formatPrice(price)}
                    </span>
                    <span className="text-sm font-medium text-ink-muted">
                      {price === 0 ? t("pricingPage.billing.freeForever") : t("pricingPage.billing.perMonth")}
                    </span>
                  </div>
                  <p className="mt-1 min-h-5 text-xs text-ink-muted">
                    {price > 0 && billing === "yearly" ? t("pricingPage.billing.billedYearly") : ""}
                  </p>
                  <a
                    href={EARLY_ACCESS_FORM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6"
                  >
                    <Button variant={highlighted ? "primary" : "outline"} className="w-full">
                      {t(`pricingPage.tiers.${tier}.cta`)}
                    </Button>
                  </a>
                  <ul className="mt-6 flex flex-col gap-2.5">
                    {(t(`pricingPage.tiers.${tier}.features`, { returnObjects: true }) as string[]).map(
                      (feature) => (
                        <li key={feature} className="flex items-start gap-2.5 text-sm text-ink-soft">
                          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-mint-soft">
                            <Check className="size-3 text-emerald-700" aria-hidden="true" />
                          </span>
                          {feature}
                        </li>
                      ),
                    )}
                  </ul>
                </article>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-peach bg-peach-soft px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            <p>{t("pricingPage.sandbox")}</p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface py-16">
        <div className="container-page">
          <h2 className="text-center text-2xl font-extrabold">{t("pricingPage.comparison.title")}</h2>
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-sm">
              <thead>
                <tr className="text-left">
                  <th scope="col" className="border-b border-line px-4 py-3 font-semibold text-ink-muted">
                    {t("pricingPage.comparison.feature")}
                  </th>
                  {TIERS.map((tier) => (
                    <th
                      key={tier}
                      scope="col"
                      className="border-b border-line px-4 py-3 font-display font-bold text-ink"
                    >
                      {t(`pricingPage.tiers.${tier}.name`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="odd:bg-canvas/60">
                    <th scope="row" className="px-4 py-3 text-left font-medium text-ink-soft">
                      {row.label}
                    </th>
                    <td className="px-4 py-3 text-ink-muted">{row.free}</td>
                    <td className="px-4 py-3 font-medium text-ink">{row.pro}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.organization}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs text-ink-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {t("pricingPage.note")}
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="container-page max-w-3xl">
          <h2 className="text-center text-2xl font-extrabold">{t("pricingPage.faq.title")}</h2>
          <div className="mt-8 flex flex-col gap-3">
            {billingFaq.map((item, index) => (
              <AccordionItem key={item.q} question={item.q} answer={item.a} defaultOpen={index === 0} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
