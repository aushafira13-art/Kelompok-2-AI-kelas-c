import Link from "next/link";
import { ArrowLeft, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";

export function ModulePlaceholder({
  title,
  description,
  phase,
  features,
}: {
  title: string;
  description: string;
  phase: string;
  features: string[];
}) {
  return (
    <div className="space-y-4">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Kembali ke beranda
      </Link>

      <header>
        <Badge tone="warning" className="mb-2">
          <Clock className="h-3 w-3" aria-hidden="true" />
          {phase}
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{description}</p>
      </header>

      <div className="card p-5">
        <h2 className="text-sm font-semibold text-ink">Yang akan tersedia</h2>
        <ul className="mt-3 space-y-2.5">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5 text-sm text-muted">
              <span
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
              />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <Link href="/dashboard" className={buttonClasses({ variant: "outline", className: "w-full" })}>
        Balik dulu ke ringkasan
      </Link>
    </div>
  );
}
