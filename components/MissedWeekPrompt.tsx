"use client";

interface MissedWeekPromptProps {
  /** Whole days since the last logged set. */
  daysSinceLastLog: number;
  /** Resume from where the mesocycle left off. */
  onResume: () => void;
  /** Restart the current week (re-log this week's sessions). */
  onRestartWeek: () => void;
  onDismiss: () => void;
}

/**
 * Fires when the last set_logs entry is >7 days ago. Offers resume vs
 * restart-week. Declarative, states the gap in days, no judgement.
 */
export default function MissedWeekPrompt({
  daysSinceLastLog,
  onResume,
  onRestartWeek,
  onDismiss,
}: MissedWeekPromptProps) {
  return (
    <div
      className="border border-stone-800 bg-stone-900 px-4 py-3 mb-3"
      style={{ borderLeftColor: "var(--note, #f59e0b)", borderLeftWidth: "2px" }}
    >
      <p className="font-display text-xs tracking-widest text-amber-500 uppercase mb-1">
        GAP IN TRAINING
      </p>
      <p className="font-mono text-xs text-stone-300 mb-3">
        {daysSinceLastLog} days since your last logged set. Resume where you left off,
        or restart this week.
      </p>
      <div className="flex gap-2">
        <button
          onClick={onResume}
          className="px-3 py-2 bg-brand text-stone-950 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          RESUME
        </button>
        <button
          onClick={onRestartWeek}
          className="px-3 py-2 bg-stone-700 text-stone-300 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          RESTART WEEK
        </button>
        <button
          onClick={onDismiss}
          className="px-3 py-2 text-stone-500 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          DISMISS
        </button>
      </div>
    </div>
  );
}
