import type { Metadata } from "next";

import { getAiConfig } from "@/lib/ai/client";
import { getUsageTodayAll } from "@/lib/ai/usage";
import { requireAdminPage } from "@/lib/auth/admin";
import { AiStatusCard } from "@/components/ai/ai-status-card";

export const metadata: Metadata = { title: "AI" };

const FEATURE_LABEL: Record<string, string> = {
  interpret: "Kategorisasi teks & suara",
  receipt: "Baca struk",
  forecast: "Penjelasan prediksi",
};

export default async function AdminAiPage() {
  await requireAdminPage();
  const ai = getAiConfig();
  const usage = await getUsageTodayAll();

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">AI</h1>
        <p className="mt-1 text-sm text-muted">
          Status layanan AI dan pemakaian hari ini (total seluruh pengguna, hari WIB). Kuota harian
          berlaku per pengguna.
        </p>
      </header>

      <AiStatusCard configured={ai.configured} />

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-ink">Pemakaian AI hari ini</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          Kalau kuota pengguna habis, pencatatan tetap jalan lewat aturan kata kunci.
        </p>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
          {usage.map((row) => (
            <div key={row.feature} className="rounded-xl bg-surface-2 px-3 py-2.5">
              <dt className="text-muted">{FEATURE_LABEL[row.feature] ?? row.feature}</dt>
              <dd className="money mt-0.5 font-semibold text-ink">
                {row.calls.toLocaleString("id-ID")} panggilan
              </dd>
              <dd className="mt-0.5 text-[11px] text-muted">
                {row.failures.toLocaleString("id-ID")} gagal ·{" "}
                {(row.tokensIn + row.tokensOut).toLocaleString("id-ID")} token · kuota{" "}
                {row.quota}/pengguna
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
