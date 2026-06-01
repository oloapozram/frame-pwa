"use client";

import { useEffect, useRef, useState } from "react";
import { getAlternatives, type AlternativeExercise } from "@/lib/exercise-alternatives";

interface ExerciseSwapModalProps {
  /** The exercise being replaced (needs muscleGroup + name). */
  exerciseName: string;
  muscleGroup: string;
  /** Current exercise id to exclude from alternatives list. */
  currentExerciseId?: string;
  onClose: () => void;
  onSwap: (alt: AlternativeExercise) => void;
}

export default function ExerciseSwapModal({
  exerciseName,
  muscleGroup,
  currentExerciseId,
  onClose,
  onSwap,
}: ExerciseSwapModalProps) {
  const [selected, setSelected] = useState<AlternativeExercise | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const alternatives = getAlternatives(muscleGroup).filter(
    (a) => a.id !== currentExerciseId
  );

  // Close on backdrop click
  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === overlayRef.current) onClose();
  }

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function handleConfirm() {
    if (!selected) return;
    onSwap(selected);
    onClose();
  }

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95 px-4"
    >
      <div className="w-full max-w-md bg-stone-900 border border-stone-800 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-5 border-b border-stone-800 shrink-0">
          <p className="font-display tracking-widest text-xs text-amber-500 uppercase mb-1">
            Substitute
          </p>
          <p className="font-display tracking-widest text-lg text-white uppercase leading-tight">
            {muscleGroup}
          </p>
          <p className="font-mono text-xs text-stone-500 mt-1 truncate">
            replacing: {exerciseName}
          </p>
        </div>

        {/* Alternatives list */}
        <div className="overflow-y-auto flex-1 p-3 space-y-2">
          {alternatives.length === 0 ? (
            <p className="font-mono text-xs text-stone-500 p-3">
              No alternatives in rotation pool for this muscle group.
            </p>
          ) : (
            alternatives.map((alt) => (
              <button
                key={alt.id}
                type="button"
                onClick={() =>
                  setSelected((prev) => (prev?.id === alt.id ? null : alt))
                }
                className={`w-full text-left p-3 border transition-colors ${
                  selected?.id === alt.id
                    ? "border-brand bg-stone-800"
                    : "border-stone-700 bg-stone-900 hover:border-stone-600"
                }`}
              >
                <p className="font-display tracking-widest text-sm text-stone-100 uppercase">
                  {alt.name}
                </p>
                <p className="font-mono text-xs text-stone-500 mt-0.5">
                  {alt.sets} sets · {alt.repsTarget} reps · {alt.rir} RIR
                </p>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-800 flex gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="bg-stone-800 text-stone-300 font-display tracking-widest text-xs uppercase py-2 px-4"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selected}
            className="flex-1 bg-brand text-stone-950 font-display tracking-widest text-xs uppercase py-2 px-4 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Use This
          </button>
        </div>
      </div>
    </div>
  );
}
