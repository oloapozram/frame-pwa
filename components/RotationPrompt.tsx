"use client";

import { useState } from "react";
import { rotationPool } from "@/lib/rotation";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";

type DayKey = "mon" | "tue" | "thu" | "fri";

interface RotationPromptProps {
  weekNumber: number;
  dayKey: DayKey;
  /** Name of the exercise scheduled to rotate (the day's primary compound). */
  exerciseName: string;
  /** Muscle group used to list rotation-pool alternatives. */
  muscleGroup: string;
  /** Called with the chosen alternative when the user confirms the rotation. */
  onSelect: (alt: AlternativeExercise) => void;
  /** Called when the user dismisses without rotating. */
  onDismiss: () => void;
}

/** Direct, declarative-then-imperative copy per the rotation movement pattern. */
const PATTERN_LABEL: Record<string, string> = {
  chest: "horizontal press",
  back: "row",
  quads: "squat pattern",
  hamstrings: "hinge",
  "posterior-chain": "deadlift",
  glutes: "hip drive",
  "shoulders-side": "lateral raise",
  "shoulders-rear": "rear delt",
  biceps: "curl",
  triceps: "triceps press",
  calves: "calf raise",
  core: "core movement",
};

export default function RotationPrompt({
  weekNumber,
  exerciseName,
  muscleGroup,
  onSelect,
  onDismiss,
}: RotationPromptProps) {
  const [selected, setSelected] = useState<AlternativeExercise | null>(null);
  const alternatives = rotationPool(muscleGroup);
  const pattern = PATTERN_LABEL[muscleGroup] ?? "primary lift";

  return (
    <div
      className="border border-stone-800 bg-stone-900 px-4 py-3 mb-3"
      style={{ borderLeftColor: "var(--brand, #f97316)", borderLeftWidth: "2px" }}
    >
      <p className="font-display text-xs tracking-widest text-orange-500 uppercase mb-1">
        ROTATION DUE
      </p>
      <p className="font-mono text-xs text-stone-300 mb-1">
        Week {weekNumber} — rotate your {pattern}.
      </p>
      <p className="font-mono text-xs text-stone-500 mb-3 truncate">
        replacing: {exerciseName}
      </p>

      <div className="border-t border-stone-800 -mx-4 px-4 max-h-56 overflow-y-auto">
        {alternatives.map((alt) => {
          const isSelected = selected?.id === alt.id;
          return (
            <button
              key={alt.id}
              onClick={() => setSelected(isSelected ? null : alt)}
              className={`w-full flex items-center justify-between border-b border-stone-800 py-2 text-left min-h-[44px] active:bg-stone-800/50 ${
                isSelected ? "bg-stone-800/60" : ""
              }`}
            >
              <span className="font-mono text-xs text-stone-300">{alt.name}</span>
              <span className="font-mono text-xs text-stone-600 ml-3 shrink-0">
                {alt.sets} × {alt.repsTarget}
                {isSelected ? " ›" : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-2 mt-3">
        <button
          onClick={() => selected && onSelect(selected)}
          disabled={!selected}
          className="px-3 py-2 bg-brand text-stone-950 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center disabled:opacity-40 disabled:cursor-not-allowed"
        >
          ROTATE
        </button>
        <button
          onClick={onDismiss}
          className="px-3 py-2 bg-stone-700 text-stone-300 font-mono text-xs tracking-widest uppercase min-h-[44px] flex items-center"
        >
          DISMISS
        </button>
      </div>
    </div>
  );
}
