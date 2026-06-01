"use client";

import { computeSuggestedLoad } from "@/lib/progression";
import type { PhaseRule } from "@/lib/phases";
import type { ProgressionSetLog, ProgressionBaseline } from "@/lib/progression";

interface SuggestedLoadRowProps {
  lastSetLog: ProgressionSetLog | null;
  baseline: ProgressionBaseline;
  phase: PhaseRule;
  /** Called with (suggestedWeight, suggestedReps) when user taps to fill */
  onFill: (weight: number, reps: number) => void;
}

export default function SuggestedLoadRow({
  lastSetLog,
  baseline,
  phase,
  onFill,
}: SuggestedLoadRowProps) {
  const suggestion = computeSuggestedLoad(lastSetLog, baseline, phase);
  const isEmpty = !lastSetLog || baseline.currentBaselineWeight === 0;

  if (isEmpty) {
    return (
      <div className="px-4 py-2 border-b border-stone-800">
        <p className="font-mono text-xs text-stone-500">{suggestion.reason}</p>
      </div>
    );
  }

  return (
    <button
      onClick={() => onFill(suggestion.suggestedWeight, suggestion.suggestedReps)}
      className="w-full text-left px-4 py-2 border-b border-stone-800 flex items-center justify-between min-h-[44px] active:bg-stone-800"
      aria-label={`Fill ${suggestion.suggestedWeight}kg × ${suggestion.suggestedReps}`}
    >
      <span className="font-mono text-xs text-stone-500 placeholder:text-stone-600">
        suggested: {suggestion.suggestedWeight}kg × {suggestion.suggestedReps}
      </span>
      <span className="font-mono text-xs text-stone-600">tap to fill ›</span>
    </button>
  );
}
