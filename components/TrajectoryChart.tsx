"use client";
import {
  ComposedChart,
  Line,
  YAxis,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import type { WeightEntry } from "@/lib/queries/useWeight";
import type { BfRangeEntry, DivergentRange } from "@/lib/frame-verdict";

interface Props {
  weights: WeightEntry[];
  bfRanges: BfRangeEntry[];
  goalWeight?: number | null;
  goalBf?: number | null;
  divergentRange?: DivergentRange;
}

type ChartPoint = {
  date: string;
  weight: number | null;
  bf: number | null;
  isDivergent: boolean;
};

function isDivergentDate(date: string, range: DivergentRange): boolean {
  if (!range) return false;
  return date >= range.startDate && date <= range.endDate;
}

export default function TrajectoryChart({
  weights,
  bfRanges,
  goalWeight,
  goalBf,
  divergentRange,
}: Props) {
  if (!weights.length && !bfRanges.length) {
    return (
      <div className="mx-4 mb-4 h-16 border border-stone-800 bg-stone-900 flex items-center justify-center">
        <span className="font-mono text-[10px] text-stone-600 tracking-widest">
          no data
        </span>
      </div>
    );
  }

  // Merge weight and BF data by date
  const dateMap = new Map<string, ChartPoint>();

  const sortedW = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  for (const w of sortedW) {
    dateMap.set(w.date, {
      date: w.date,
      weight: w.weight,
      bf: null,
      isDivergent: isDivergentDate(w.date, divergentRange ?? null),
    });
  }

  for (const b of bfRanges) {
    const mid = (b.bfRange[0] + b.bfRange[1]) / 2;
    const existing = dateMap.get(b.date);
    if (existing) {
      existing.bf = mid;
    } else {
      dateMap.set(b.date, {
        date: b.date,
        weight: null,
        bf: mid,
        isDivergent: isDivergentDate(b.date, divergentRange ?? null),
      });
    }
  }

  const data = Array.from(dateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      weightNormal: !d.isDivergent ? d.weight : null,
      weightDivergent: d.isDivergent ? d.weight : null,
    }));

  // Weight domain
  const wVals = data.filter((d) => d.weight != null).map((d) => d.weight!);
  if (goalWeight != null) wVals.push(goalWeight);
  const wMin = wVals.length ? Math.min(...wVals) - 2 : 0;
  const wMax = wVals.length ? Math.max(...wVals) + 2 : 100;

  // BF domain
  const bfVals = data.filter((d) => d.bf != null).map((d) => d.bf!);
  if (goalBf != null) bfVals.push(goalBf);
  const bfMin = bfVals.length ? Math.min(...bfVals) - 1 : 0;
  const bfMax = bfVals.length ? Math.max(...bfVals) + 1 : 30;

  const hasBf = bfRanges.length > 0;

  return (
    <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 px-0 py-2">
      <p className="font-mono text-[10px] text-stone-600 tracking-widest px-3 mb-1">
        trajectory · 90d
      </p>
      <ResponsiveContainer width="100%" height={60}>
        <ComposedChart
          data={data}
          margin={{ top: 4, right: 4, left: 0, bottom: 4 }}
        >
          <YAxis
            yAxisId="weight"
            domain={[wMin, wMax]}
            hide
          />
          {hasBf && (
            <YAxis
              yAxisId="bf"
              orientation="right"
              domain={[bfMin, bfMax]}
              hide
            />
          )}

          {/* Goal weight reference line */}
          {goalWeight != null && (
            <ReferenceLine
              y={goalWeight}
              yAxisId="weight"
              stroke="#57534e"
              strokeDasharray="4 2"
              strokeWidth={1}
            />
          )}

          {/* Goal BF reference line */}
          {goalBf != null && hasBf && (
            <ReferenceLine
              y={goalBf}
              yAxisId="bf"
              stroke="#57534e"
              strokeDasharray="4 2"
              strokeWidth={1}
            />
          )}

          {/* Normal weight line — stone-300 */}
          <Line
            yAxisId="weight"
            type="monotone"
            dataKey="weightNormal"
            stroke="#d6d3d1"
            strokeWidth={1.5}
            dot={false}
            activeDot={false}
            connectNulls={false}
            isAnimationActive={false}
          />

          {/* Divergent weight line — red */}
          <Line
            yAxisId="weight"
            type="monotone"
            dataKey="weightDivergent"
            stroke="#ef4444"
            strokeWidth={2}
            dot={false}
            activeDot={false}
            connectNulls={false}
            isAnimationActive={false}
          />

          {/* BF line — brand orange */}
          {hasBf && (
            <Line
              yAxisId="bf"
              type="monotone"
              dataKey="bf"
              stroke="#ff4d00"
              strokeWidth={1.5}
              dot={{ r: 2, fill: "#ff4d00", strokeWidth: 0 }}
              activeDot={false}
              connectNulls
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
