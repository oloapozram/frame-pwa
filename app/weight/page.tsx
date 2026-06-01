"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useWeight } from "@/lib/queries/useWeight";
import { useSettings } from "@/lib/queries/useSettings";
import { weekAverage, totalChange } from "@/lib/weight-math";
import AddWeightModal from "@/components/AddWeightModal";

// WeightChart must be dynamic — Recharts requires browser
const WeightChart = dynamic(() => import("@/components/WeightChart"), {
  ssr: false,
  loading: () => (
    <div className="bg-stone-900 border border-stone-800 p-4 h-[220px] flex items-center justify-center text-stone-500 font-mono text-sm">
      LOADING...
    </div>
  ),
});

function toDisplay(kg: number, unit: "kg" | "lb"): number {
  return unit === "lb" ? Math.round(kg * 2.20462 * 10) / 10 : Math.round(kg * 10) / 10;
}

function trendArrow(entries: Array<{ weight: number }>): {
  arrow: string;
  color: string;
} {
  if (entries.length < 2) return { arrow: "→", color: "text-stone-500" };
  const last = entries[entries.length - 1].weight;
  const prev = entries[entries.length - 2].weight;
  if (last > prev) return { arrow: "↑", color: "text-red-500" };
  if (last < prev) return { arrow: "↓", color: "text-brand" };
  return { arrow: "→", color: "text-stone-500" };
}

export default function WeightPage() {
  const [showModal, setShowModal] = useState(false);

  const { data: entries = [], isLoading: weightLoading } = useWeight();
  const { data: settings } = useSettings();

  // TODO: If useSettings is unavailable, hard-code 'kg' display
  const unit = settings?.weight_unit ?? "kg";

  // Sort ascending for all computations
  const sorted = [...entries].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const latest = sorted[sorted.length - 1];
  const currentDisplay = latest ? toDisplay(latest.weight, unit) : null;
  const { arrow, color } = trendArrow(sorted);

  const thisWeekAvg = weekAverage(sorted, 0);
  const lastWeekAvg = weekAverage(sorted, 1);
  const { absolute: totalAbs } = totalChange(sorted);

  const thisWeekDisplay =
    thisWeekAvg != null ? toDisplay(thisWeekAvg, unit).toFixed(1) : "—";
  const lastWeekDisplay =
    lastWeekAvg != null ? toDisplay(lastWeekAvg, unit).toFixed(1) : "—";
  const totalAbsDisplay = Math.abs(toDisplay(totalAbs, unit)).toFixed(1);
  const totalSign = totalAbs < 0 ? "-" : totalAbs > 0 ? "+" : "";
  const totalDeltaColor = totalAbs < 0 ? "text-brand" : "text-stone-500";

  return (
    <div className="max-w-md mx-auto p-4 pb-32">
      {/* Header: current weight + trend */}
      <div className="flex items-end gap-3 mb-6 pt-2">
        <span className="font-display text-6xl font-mono text-white leading-none">
          {weightLoading ? "—" : currentDisplay != null ? currentDisplay : "—"}
        </span>
        <span className="font-mono text-xl text-stone-400 mb-1">{unit}</span>
        <span className={`font-display text-4xl leading-none mb-1 ${color}`}>
          {arrow}
        </span>
      </div>

      {/* Chart */}
      <WeightChart entries={sorted} unit={unit} />

      {/* Stat blocks */}
      <div className="mt-4 grid grid-cols-3 gap-px bg-stone-800">
        <div className="bg-stone-900 border border-stone-800 p-3">
          <p className="font-display text-[10px] tracking-widest text-stone-400 mb-1">
            THIS WEEK AVG
          </p>
          <p className="font-mono text-lg text-white">
            {thisWeekDisplay}
            <span className="text-xs text-stone-500 ml-1">{unit}</span>
          </p>
        </div>
        <div className="bg-stone-900 border border-stone-800 p-3">
          <p className="font-display text-[10px] tracking-widest text-stone-400 mb-1">
            LAST WEEK AVG
          </p>
          <p className="font-mono text-lg text-white">
            {lastWeekDisplay}
            <span className="text-xs text-stone-500 ml-1">{unit}</span>
          </p>
        </div>
        <div className="bg-stone-900 border border-stone-800 p-3">
          <p className="font-display text-[10px] tracking-widest text-stone-400 mb-1">
            TOTAL Δ
          </p>
          <p className={`font-mono text-lg ${totalDeltaColor}`}>
            {sorted.length >= 2
              ? `${totalSign}${totalAbsDisplay}`
              : "—"}
            {sorted.length >= 2 && (
              <span className="text-xs text-stone-500 ml-1">{unit}</span>
            )}
          </p>
        </div>
      </div>

      {/* FAB */}
      <button
        onClick={() => setShowModal(true)}
        className="fixed bottom-24 right-4 w-14 h-14 bg-brand text-stone-950 font-display text-3xl flex items-center justify-center z-40"
        aria-label="Add weight entry"
      >
        +
      </button>

      {showModal && (
        <AddWeightModal unit={unit} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
