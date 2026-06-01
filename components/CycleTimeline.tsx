"use client";

import { PHASE_RULES } from "@/lib/phases";

interface Props {
  currentWeek: number | null;
}

const WEEKS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/**
 * 9-week mesocycle timeline (8 build + 1 deload per PHASE_RULES).
 * Highlights the current week and labels each week's phase.
 * currentWeek = null (no active mesocycle) renders the bare timeline,
 * nothing highlighted — never crashes on sparse data.
 */
export default function CycleTimeline({ currentWeek }: Props) {
  return (
    <div className="mx-4 mb-4 border border-stone-800 bg-stone-900">
      <p className="font-mono text-[10px] text-stone-600 tracking-widest px-3 pt-2 pb-1">
        mesocycle · 9 weeks
      </p>
      <div className="grid grid-cols-9 gap-px bg-stone-800 border-t border-stone-800">
        {WEEKS.map((week) => {
          const rule = PHASE_RULES[week];
          const isCurrent = week === currentWeek;
          const isDeload = rule.phase === "deload";
          return (
            <div
              key={week}
              className={`flex flex-col items-center justify-center py-2 ${
                isCurrent ? "bg-stone-800" : "bg-stone-900"
              }`}
            >
              <span
                className={`font-mono text-xs tabular-nums ${
                  isCurrent
                    ? "text-brand"
                    : isDeload
                    ? "text-amber-500"
                    : "text-stone-300"
                }`}
              >
                {week}
              </span>
              <span
                className={`mt-1 font-mono text-[8px] tracking-widest uppercase ${
                  isCurrent ? "text-brand" : "text-stone-600"
                }`}
              >
                {rule.label.slice(0, 4)}
              </span>
              {isCurrent && <span className="mt-1 h-0.5 w-3 bg-brand" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
