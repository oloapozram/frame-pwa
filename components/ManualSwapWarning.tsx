"use client";

interface ManualSwapWarningProps {
  /** First tap arms; the consumer flips this and the button text changes. */
  confirmArmed: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Shown inside the substitute flow when the user swaps OUTSIDE a scheduled
 * rotation week. 2-tap confirm (mirrors the confirmReset pattern in
 * app/training/page.tsx). Copy explains rotations are scheduled for a reason.
 */
export default function ManualSwapWarning({
  confirmArmed,
  onConfirm,
  onCancel,
}: ManualSwapWarningProps) {
  return (
    <div
      className="border border-stone-800 bg-stone-900 px-4 py-3"
      style={{ borderLeftColor: "var(--note, #f59e0b)", borderLeftWidth: "2px" }}
    >
      <p className="font-mono text-xs text-stone-300 mb-3">
        This is not a scheduled rotation week. Rotations are timed to the mesocycle
        — swapping off-schedule breaks the progression. Swap anyway?
      </p>
      <div className="flex gap-2">
        <button
          onClick={onConfirm}
          className="px-3 py-2 bg-brand text-stone-950 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          {confirmArmed ? "CONFIRM SWAP" : "SWAP ANYWAY"}
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-2 bg-stone-700 text-stone-300 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          CANCEL
        </button>
      </div>
    </div>
  );
}
