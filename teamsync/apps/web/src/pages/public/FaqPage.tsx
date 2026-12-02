import { useTranslation } from "react-i18next";
import { MessageCircle } from "lucide-react";
import { PageMeta } from "@/components/shared/PageMeta";
import { AccordionItem } from "@/components/shared/Accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EARLY_ACCESS_FORM_URL } from "@/lib/links";

export function FaqPage() {
  const { t } = useTranslation();
  const groups = t("faqPage.groups", { returnObjects: true }) as {
    name: string;
    items: { q: string; a: string }[];
  }[];

  return (
    <>
      <PageMeta titleKey="faqPage.meta.title" />

      <section className="border-b border-line bg-surface py-16 lg:py-20">
        <div className="container-page max-w-3xl text-center">
          <Badge variant="peach" className="mb-5">
            {t("faqPage.hero.eyebrow")}
          </Badge>
          <h1 className="text-balance-pretty text-4xl font-extrabold leading-tight sm:text-5xl">
            {t("faqPage.hero.title")}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-muted">
            {t("faqPage.hero.subtitle")}
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[0.55fr_1.45fr]">
          <nav aria-label={t("faqPage.hero.eyebrow")} className="hidden lg:block">
            <ul className="sticky top-24 flex flex-col gap-1">
              {groups.map((group, index) => (
                <li key={group.name}>
                  <a
                    href={`#faq-group-${index}`}
                    className="block rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-primary-50 hover:text-ink"
                  >
                    {group.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-10">
            {groups.map((group, index) => (
              <div key={group.name} id={`faq-group-${index}`} className="scroll-mt-24">
                <h2 className="mb-4 font-display text-lg font-extrabold">{group.name}</h2>
                <div className="flex flex-col gap-3">
                  {group.items.map((item, index) => (
                    <AccordionItem
                      key={item.q}
                      question={item.q}
                      answer={item.a}
                      defaultOpen={index === 0 && group === groups[0]}
                    />
                  ))}
                </div>
              </div>
            ))}

            <div className="rounded-3xl border border-primary-200 bg-primary-50 p-6 sm:p-8">
              <span className="grid size-11 place-items-center rounded-2xl bg-surface text-primary-600">
                <MessageCircle className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold">{t("faqPage.contact.title")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("faqPage.contact.subtitle")}</p>
              <a
                href={EARLY_ACCESS_FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-block"
              >
                <Button>{t("faqPage.contact.cta")}</Button>
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
