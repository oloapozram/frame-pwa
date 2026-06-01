"use client";
import type { VerdictResult } from "@/lib/frame-verdict";

interface Props {
  verdict?: VerdictResult | null;
  hasGoal: boolean;
  estimatedMonths?: number | null;
  weeksElapsed?: number;
}

const VERDICT_COPY: Record<string, string> = {
  "on-pace": "on pace",
  ahead: "ahead",
  behind: "behind",
  divergent: "divergent",
  "early-days": "early days",
};

function weeksLabel(w: number): string {
  const abs = Math.abs(Math.round(w));
  return abs === 1 ? "1 week" : `${abs} weeks`;
}

export default function GapCard({
  verdict,
  hasGoal,
  estimatedMonths,
  weeksElapsed = 0,
}: Props) {
  if (!hasGoal || !estimatedMonths) {
    return (
      <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 px-4 py-4">
        <p className="font-mono text-sm text-stone-500 tracking-widest">
          set the goal first.
        </p>
      </div>
    );
  }

  if (!verdict || verdict.verdict === "early-days") {
    return (
      <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 px-4 py-4">
        <p className="font-mono text-2xl font-semibold text-stone-300 tracking-tight mb-1">
          early days
        </p>
        <p className="font-mono text-xs text-stone-600 tracking-widest">
          need 4 weeks of data
        </p>
      </div>
    );
  }

  const { verdict: v, deltas } = verdict;
  const verdictWord = VERDICT_COPY[v] ?? v;

  const verdictColor =
    v === "divergent"
      ? "text-red-500"
      : v === "ahead"
      ? "text-brand"
      : v === "behind"
      ? "text-stone-400"
      : "text-stone-100";

  const monthsRemaining = Math.max(
    0,
    estimatedMonths - weeksElapsed / (365.25 / 7 / 12)
  );

  return (
    <div className="mx-4 mb-4 border border-stone-800 bg-stone-900 px-4 py-4">
      {/* Verdict word */}
      <p className={`font-mono text-3xl font-semibold tracking-tight mb-3 ${verdictColor}`}>
        {verdictWord}
      </p>

      {/* Delta row */}
      <div className="flex items-baseline gap-4 mb-2">
        {deltas.trendWeightKgPerWeek != null && (
          <span className="font-mono text-xs text-stone-400 tabular-nums">
            {deltas.trendWeightKgPerWeek > 0 ? "+" : ""}
            {deltas.trendWeightKgPerWeek.toFixed(2)} kg/wk
          </span>
        )}

        {deltas.trendBf != null && (
          <span className="font-mono text-xs text-stone-400 tabular-nums">
            {deltas.trendBf > 0 ? "+" : ""}
            {deltas.trendBf.toFixed(2)}% BF/wk
          </span>
        )}
      </div>

      {/* Offset line */}
      {v !== "on-pace" && v !== "divergent" && Math.abs(deltas.weeksOffset) >= 1 && (
        <p className="font-mono text-xs text-stone-500 tracking-widest">
          {deltas.weeksOffset < 0
            ? `${weeksLabel(deltas.weeksOffset)} ahead of schedule`
            : `${weeksLabel(deltas.weeksOffset)} behind schedule`}
        </p>
      )}

      {v === "divergent" && (
        <p className="font-mono text-xs text-stone-500 tracking-widest">
          trajectory reversed — reassess nutrition
        </p>
      )}

      {/* Months remaining */}
      <p className="font-mono text-[10px] text-stone-600 tracking-widest mt-3">
        {monthsRemaining.toFixed(1)} months to goal
      </p>
    </div>
  );
}
