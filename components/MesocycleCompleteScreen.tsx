"use client";

interface MesocycleCompleteScreenProps {
  /** Mesocycle number just finished (1, 2, 3…). */
  mesocycleNumber: number;
  /** Total weeks in the finished mesocycle. */
  lengthWeeks: number;
  /** Start the next mesocycle. */
  onStartNext: () => void;
  /** Disables CTA + swaps label to "Starting…" while RPC in flight. */
  isPending?: boolean;
  /** Optional error string surfaced below the CTA. */
  errorMessage?: string;
}

/**
 * Replaces the normal training view when the mesocycle is complete:
 *   completed_at IS NULL AND current_week === 9 AND all week-9 sessions done.
 * Celebratory-but-direct — states the outcome, no praise, no exclamation.
 */
export default function MesocycleCompleteScreen({
  mesocycleNumber,
  lengthWeeks,
  onStartNext,
  isPending = false,
  errorMessage,
}: MesocycleCompleteScreenProps) {
  return (
    <div className="max-w-md mx-auto p-4 pb-24">
      <div className="bg-stone-900 border border-stone-800 px-4 py-6">
        <p className="font-display text-xs tracking-widest text-stone-400 uppercase mb-2">
          MESOCYCLE {mesocycleNumber} CLOSED
        </p>
        <p className="font-display text-xl tracking-wide text-white uppercase leading-tight mb-3">
          {lengthWeeks} WEEKS DONE
        </p>
        <p className="font-mono text-xs text-stone-400 mb-6">
          Deload week logged. The block is complete. Start the next mesocycle to
          re-test and reset your baselines.
        </p>
        <button
          onClick={onStartNext}
          disabled={isPending}
          className="w-full px-4 py-3 bg-brand text-stone-950 font-display tracking-widest text-sm uppercase min-h-[44px] flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isPending
            ? `STARTING MESOCYCLE ${mesocycleNumber + 1}…`
            : `START MESOCYCLE ${mesocycleNumber + 1}`}
        </button>
        {errorMessage ? (
          <p className="font-mono text-xs text-amber-400 mt-3">{errorMessage}</p>
        ) : null}
      </div>
    </div>
  );
}
