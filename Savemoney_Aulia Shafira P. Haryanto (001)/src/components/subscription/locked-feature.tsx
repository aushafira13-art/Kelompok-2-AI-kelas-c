import Link from "next/link";
import { Lock } from "lucide-react";

import {
  PRO_FEATURES,
  PRO_FEATURE_MESSAGES,
  type ProFeatureKey,
} from "@/lib/subscription/access";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";

/**
 * Kartu pengganti untuk fitur Pro yang terkunci. Data lama tetap tampil di
 * halaman pemanggil; kartu ini hanya menutup pembuatan/pengubahan baru.
 */
export function LockedFeature({
  feature,
  title,
}: {
  feature: ProFeatureKey;
  title: string;
}) {
  const href =
    feature === PRO_FEATURES.eventBudget
      ? "/langganan"
      : `/langganan?fitur=${feature}`;
  return (
    <section className="card space-y-2 p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-ink">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <Badge tone="warning">Pro</Badge>
      </div>
      <p className="text-xs text-muted">{PRO_FEATURE_MESSAGES[feature]}</p>
      <Link
        href={href}
        className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })}
      >
        Lihat paket Pro
      </Link>
    </section>
  );
}
