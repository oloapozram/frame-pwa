"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { movingAverage } from "@/lib/weight-math";
import type { WeightEntry } from "@/lib/queries/useWeight";

type Props = {
  entries: WeightEntry[];
  unit: "kg" | "lb";
};

function toDisplay(kg: number, unit: "kg" | "lb"): number {
  return unit === "lb" ? Math.round(kg * 2.20462 * 10) / 10 : Math.round(kg * 10) / 10;
}

const CustomTooltip = ({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
  unit: "kg" | "lb";
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-stone-900 border border-stone-700 p-2 text-xs font-mono">
      <p className="text-stone-400 mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {typeof p.value === "number" ? p.value.toFixed(1) : "—"} {p.name === "BF%" ? "%" : unit}
        </p>
      ))}
    </div>
  );
};

export default function WeightChart({ entries, unit }: Props) {
  if (!entries.length) {
    return (
      <div className="bg-stone-900 border border-stone-800 p-4 flex items-center justify-center h-48 text-stone-500 font-mono text-sm">
        NO DATA
      </div>
    );
  }

  // Last 12 weeks of data
  const enriched = movingAverage(entries);
  const hasBf = entries.some((e) => e.bodyFat != null);

  const chartData = enriched.map((e) => ({
    date: format(parseISO(e.date), "MMM dd"),
    weight: toDisplay(e.weight, unit),
    ma: e.ma != null ? Math.round(toDisplay(e.ma, unit) * 10) / 10 : null,
    bf: e.bodyFat != null ? e.bodyFat : null,
  }));

  // Y-axis domain with 1kg padding
  const weights = entries.map((e) => toDisplay(e.weight, unit));
  const minW = Math.min(...weights) - 1;
  const maxW = Math.max(...weights) + 1;

  return (
    <div className="bg-stone-900 border border-stone-800 p-4">
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData} margin={{ top: 4, right: hasBf ? 32 : 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#44403c" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#78716c", fontSize: 10, fontFamily: "JetBrains Mono" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="weight"
            domain={[minW, maxW]}
            tick={{ fill: "#78716c", fontSize: 10, fontFamily: "JetBrains Mono" }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          {hasBf && (
            <YAxis
              yAxisId="bf"
              orientation="right"
              domain={["auto", "auto"]}
              tick={{ fill: "#f59e0b", fontSize: 10, fontFamily: "JetBrains Mono" }}
              axisLine={false}
              tickLine={false}
              width={28}
              unit="%"
            />
          )}
          <Tooltip
            content={<CustomTooltip unit={unit} />}
          />
          <Line
            yAxisId="weight"
            type="monotone"
            dataKey="weight"
            name="Weight"
            stroke="#ff4d00"
            strokeWidth={2}
            dot={{ r: 3, fill: "#ff4d00", strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
          <Line
            yAxisId="weight"
            type="monotone"
            dataKey="ma"
            name="7d MA"
            stroke="#ffffff"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
            activeDot={false}
          />
          {hasBf && (
            <Line
              yAxisId="bf"
              type="monotone"
              dataKey="bf"
              name="BF%"
              stroke="#f59e0b"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              dot={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
