"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BalancePoint } from "@/lib/forecast/forecast";
import { formatRupiah, formatRupiahShort } from "@/lib/utils";

export function BalanceChart({
  series,
  todayDay,
  runOutDay,
}: {
  series: BalancePoint[];
  todayDay: number;
  runOutDay: number | null;
}) {
  return (
    <div>
      <div className="h-44 w-full" role="img" aria-label="Grafik proyeksi saldo sampai akhir bulan">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="balance-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.3} />
                <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="day"
              interval={4}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
            />
            <YAxis
              width={54}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "var(--muted)" }}
              tickFormatter={(value: number) => formatRupiahShort(value)}
            />
            <Tooltip
              labelFormatter={(label) => `Tanggal ${label}`}
              formatter={(value) => formatRupiah(Number(value))}
              contentStyle={{
                borderRadius: 12,
                border: "1px solid var(--line)",
                background: "var(--surface)",
                color: "var(--ink)",
                fontSize: 12,
              }}
            />
            <ReferenceLine
              x={todayDay}
              stroke="var(--muted)"
              strokeDasharray="2 3"
              label={{ value: "hari ini", position: "insideTopRight", fontSize: 9, fill: "var(--muted)" }}
            />
            {runOutDay !== null ? (
              <ReferenceLine
                x={runOutDay}
                stroke="var(--danger)"
                strokeDasharray="4 4"
                label={{ value: "habis", position: "insideTopLeft", fontSize: 9, fill: "var(--danger)" }}
              />
            ) : null}
            <Area
              type="monotone"
              dataKey="actual"
              stroke="var(--brand-strong)"
              strokeWidth={2}
              fill="url(#balance-fill)"
              dot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="projected"
              stroke="var(--brand)"
              strokeWidth={2}
              strokeDasharray="5 4"
              fill="none"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-3 text-[10px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-0.5 w-4 rounded bg-brand-strong" />
          Saldo aktual
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="h-0.5 w-4 rounded border-t-2 border-dashed border-brand" />
          Proyeksi
        </span>
        {runOutDay !== null ? (
          <span className="inline-flex items-center gap-1 text-danger">
            <span aria-hidden="true" className="h-0.5 w-4 rounded border-t-2 border-dashed border-danger" />
            Perkiraan habis
          </span>
        ) : null}
      </div>
    </div>
  );
}
