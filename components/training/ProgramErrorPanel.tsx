"use client";

// Shared error UI for the "program exists but is unusable" state — currently
// used by /training and /cycle when `useActiveProgram().source === "error"`
// (ghost program, or RLS / network failure on the exercises fetch). Mirrors
// the house error pattern from `app/onboarding/plan/page.tsx` so the look
// stays consistent across the three error surfaces.
//
// House style notes:
//   - amber accent bar on the left (border-l-4 border-amber-500)
//   - font-display tracking-widest text-xs uppercase for the title
//   - no rounded-* anywhere (sharp corners are part of the brand)
//   - full-width buttons, stacked, primary above back

interface ProgramErrorPanelProps {
  /** Pill / accent-bar title. Default "Error". */
  title?: string;
  /** Body text describing what happened. */
  message?: string;
  /** Primary CTA handler. Hidden when not provided. */
  onRetry?: () => void;
  /** Primary CTA label. Default "Try Again". */
  retryLabel?: string;
  /** Secondary CTA handler. Hidden when not provided. */
  onBack?: () => void;
  /** Secondary CTA label. Default "Go Back". */
  backLabel?: string;
}

export default function ProgramErrorPanel({
  title = "Error",
  message,
  onRetry,
  retryLabel = "Try Again",
  onBack,
  backLabel = "Go Back",
}: ProgramErrorPanelProps) {
  return (
    <div className="px-4 pt-6 space-y-4">
      <div className="bg-stone-900 border-l-4 border-amber-500 p-4">
        <p className="font-display tracking-widest text-xs text-amber-500 uppercase mb-1">
          {title}
        </p>
        {message && (
          <p className="font-mono text-sm text-stone-300 leading-relaxed">
            {message}
          </p>
        )}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="w-full bg-stone-800 text-stone-200 font-display tracking-widest text-xs uppercase py-3"
        >
          {retryLabel}
        </button>
      )}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="w-full bg-transparent text-stone-500 font-display tracking-widest text-xs uppercase py-2"
        >
          {backLabel}
        </button>
      )}
    </div>
  );
}
