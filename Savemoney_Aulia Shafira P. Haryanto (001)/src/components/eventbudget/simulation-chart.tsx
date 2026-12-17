"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRupiah, formatRupiahShort } from "@/lib/utils";

export type SimulationPoint = {
  participants: number;
  total: number;
  perParticipant: number;
  ticketPrice: number;
};

export function SimulationChart({ data }: { data: SimulationPoint[] }) {
  if (data.length === 0) {
    return <p className="py-6 text-center text-xs text-muted">Belum ada komponen biaya untuk disimulasikan.</p>;
  }

  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="participants"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => `${value} org`}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatRupiahShort(value).replace("Rp ", "")}
          />
          <Tooltip
            formatter={(value, _name, item) => {
              const point = item?.payload as SimulationPoint | undefined;
              const lines = [formatRupiah(Number(value))];
              if (point) lines.push(`Per peserta ${formatRupiah(point.perParticipant)}`);
              return [lines.join(" · "), "Total biaya"];
            }}
            labelFormatter={(label) => `${label} peserta`}
            contentStyle={{
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--card)",
              color: "var(--foreground)",
              fontSize: 12,
            }}
          />
          <Bar dataKey="total" fill="var(--brand)" radius={[6, 6, 0, 0]} maxBarSize={40} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
