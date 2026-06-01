"use client";

interface DeloadBannerProps {
  weekNumber: number;
}

/**
 * Shown during the deload week (meso week 9). Declarative, no praise.
 * Prescriptions are halved by computeSuggestedLoad (lib/progression deload branch)
 * — this banner only states the protocol; it does not compute it.
 */
export default function DeloadBanner({ weekNumber }: DeloadBannerProps) {
  return (
    <div
      className="border border-stone-800 bg-stone-900 px-4 py-3 mb-3"
      style={{ borderLeftColor: "var(--note, #f59e0b)", borderLeftWidth: "2px" }}
    >
      <p className="font-display text-xs tracking-widest text-amber-500 uppercase mb-1">
        DELOAD WEEK
      </p>
      <p className="font-mono text-xs text-stone-300">
        Week {weekNumber}. Load and volume cut to 50%. Move well, recover, hold form.
      </p>
    </div>
  );
}
