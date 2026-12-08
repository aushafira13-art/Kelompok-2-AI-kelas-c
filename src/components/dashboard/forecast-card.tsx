import { CalendarClock, Info, Sparkles, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { addDays, formatDateID } from "@/lib/date";
import type { ForecastLevel } from "@/lib/forecast/forecast";
import type { DashboardForecast } from "@/lib/queries/forecast";
import { formatRupiah, formatRupiahShort } from "@/lib/utils";

const levelMeta: Record<ForecastLevel, { label: string; tone: "success" | "warning" | "danger" }> = {
  safe: { label: "Aman", tone: "success" },
  yellow: { label: "Waspada", tone: "warning" },
  red: { label: "Kritis", tone: "danger" },
};

const confidenceLabel = {
  low: "data masih sedikit",
  medium: "cukup stabil",
  high: "pola sudah jelas",
};

function formatDayMonth(date: Date): string {
  return formatDateID(date, { day: "numeric", month: "long" });
}

export function ForecastCard({ data }: { data: DashboardForecast }) {
  const { forecast, copy, narrative, scheduled } = data;
  const meta = levelMeta[forecast.level];
  const now = new Date();
  const runOutDate =
    forecast.runOutDay === null
      ? null
      : addDays(now, forecast.runOutDay - forecast.todayDay);

  const earliestDate =
    forecast.earliestDay === null ? null : addDays(now, forecast.earliestDay - forecast.todayDay);
  const latestDate =
    forecast.latestDay === null ? null : addDays(now, forecast.latestDay - forecast.todayDay);

  const rangeText =
    earliestDate && latestDate && forecast.earliestDay !== forecast.latestDay
      ? `Perkiraan antara ${formatDayMonth(earliestDate)} dan ${formatDayMonth(latestDate)}.`
      : null;

  return (
    <section className="card animate-rise p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          Prediksi uang saku
        </p>
        <Badge tone={meta.tone}>
          {forecast.level === "red" ? (
            <TriangleAlert className="h-3 w-3" aria-hidden="true" />
          ) : null}
          {meta.label}
        </Badge>
      </div>

      <p className="mt-2 text-base font-bold leading-snug text-ink">{copy.headline}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">{copy.detail}</p>
      {rangeText ? <p className="mt-1 text-[11px] leading-relaxed text-muted">{rangeText}</p> : null}

      <div className="mt-3 rounded-xl bg-surface-2 p-3">
        <p className="flex items-center gap-1 text-[11px] font-semibold text-ink">
          <Sparkles className="h-3.5 w-3.5 text-brand-strong dark:text-brand" aria-hidden="true" />
          Saran
          <span className="ml-1 rounded-full bg-surface px-1.5 py-0.5 text-[9px] font-medium text-muted">
            {narrative.source === "ai" ? "AI" : "otomatis"}
          </span>
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink">
          {narrative.source === "ai" ? narrative.summary : null}
          {narrative.source === "ai" ? " " : null}
          {narrative.suggestion}
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-line px-3 py-2">
          <dt className="text-[10px] text-muted">Batas aman/hari</dt>
          <dd className="money mt-0.5 text-sm font-bold text-ink">{formatRupiah(forecast.safePerDay)}</dd>
        </div>
        <div className="rounded-xl border border-line px-3 py-2">
          <dt className="text-[10px] text-muted">Proyeksi habis</dt>
          <dd className="mt-0.5 text-sm font-bold text-ink">
            {runOutDate ? formatDayMonth(runOutDate) : "Cukup sampai akhir bulan"}
          </dd>
        </div>
        <div className="rounded-xl border border-line px-3 py-2">
          <dt className="text-[10px] text-muted">Sisa uang</dt>
          <dd className="money mt-0.5 text-sm font-bold text-ink">
            {formatRupiahShort(Math.max(forecast.remaining, 0))}
          </dd>
        </div>
        <div className="rounded-xl border border-line px-3 py-2">
          <dt className="text-[10px] text-muted">Sisa hari</dt>
          <dd className="mt-0.5 text-sm font-bold text-ink">{forecast.remainingDays} hari</dd>
        </div>
      </dl>

      {scheduled.length > 0 ? (
        <div className="mt-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Tagihan rutin</p>
          <ul className="mt-1 space-y-1">
            {scheduled.map((item) => (
              <li key={`${item.label}-${item.dayOfMonth}`} className="flex items-center justify-between text-[11px]">
                <span className="text-muted">
                  {item.label} · tgl {item.dayOfMonth}
                </span>
                <span className="money font-semibold text-ink">{formatRupiah(item.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-3 flex items-start gap-1 text-[10px] leading-relaxed text-muted">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        Dihitung dari {forecast.daysCovered} hari data ({confidenceLabel[forecast.confidence]}). Angka
        diperbarui setiap kali kamu mencatat pengeluaran.
      </p>
    </section>
  );
}
