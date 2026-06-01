"use client";

import { useEffect, useRef, useState } from "react";
import { getAlternatives, type AlternativeExercise } from "@/lib/exercise-alternatives";
import type { ProgramExercise } from "@/lib/program-v7";
import ManualSwapWarning from "./ManualSwapWarning";

interface SubstituteModalProps {
  /** Exercise being replaced. */
  exercise: ProgramExercise;
  /** "today" = session-local swap; "permanent" = DB update (no today option). */
  mode?: "both" | "permanent";
  /** ISO date string — needed for today-only path. */
  date?: string;
  /** True when this permanent swap is happening OUTSIDE a scheduled rotation week. */
  offSchedule?: boolean;
  onClose: () => void;
  onSwapToday?: (alt: AlternativeExercise) => void;
  onSwapPermanent?: (alt: AlternativeExercise) => Promise<void>;
}

export default function SubstituteModal({
  exercise,
  mode = "both",
  offSchedule = false,
  onClose,
  onSwapToday,
  onSwapPermanent,
}: SubstituteModalProps) {
  const [selected, setSelected] = useState<AlternativeExercise | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  // Off-schedule permanent swap: 2-tap confirm (mirrors confirmReset pattern).
  const [swapArmed, setSwapArmed] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  const alternatives = getAlternatives(exercise.muscleGroup);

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

  async function handleSwapToday() {
    if (!selected || !onSwapToday) return;
    onSwapToday(selected);
    onClose();
  }

  async function doPermanentSwap() {
    if (!selected || !onSwapPermanent) return;
    setBusy(true);
    setFeedback(null);
    await onSwapPermanent(selected);
    setBusy(false);
    onClose();
  }

  function handleSwapPermanentClick() {
    if (!selected || !onSwapPermanent) return;
    // Off-schedule: gate behind the manual-swap warning's 2-tap confirm.
    if (offSchedule && !swapArmed) {
      setSwapArmed(true);
      return;
    }
    void doPermanentSwap();
  }

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95 px-4"
    >
      <div className="w-full max-w-md bg-stone-900 border border-stone-800 p-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="mb-4 shrink-0">
          <p className="font-display tracking-widest text-xs text-orange-500 uppercase mb-1">
            SUBSTITUTE
          </p>
          <p className="font-display tracking-widest text-lg text-white uppercase leading-tight">
            {exercise.muscleGroup}
          </p>
          <p className="font-mono text-xs text-stone-500 mt-1 truncate">
            replacing: {exercise.name}
          </p>
        </div>

        {/* Alternatives list */}
        <div className="overflow-y-auto flex-1 -mx-6 px-6">
          {alternatives.length === 0 ? (
            <p className="font-mono text-xs text-stone-500 py-4">
              No alternatives for this muscle group.
            </p>
          ) : (
            alternatives.map((alt) => {
              const isSelected = selected?.id === alt.id;
              return (
                <button
                  key={alt.id}
                  onClick={() => setSelected(isSelected ? null : alt)}
                  className={`w-full flex items-center justify-between border-b border-stone-800 py-3 text-left transition-colors active:bg-stone-800/50 ${
                    isSelected ? "bg-stone-800/60" : ""
                  }`}
                >
                  <div>
                    <p className="font-display text-sm tracking-wide text-white uppercase leading-tight">
                      {alt.name}
                    </p>
                    <p className="font-mono text-xs text-stone-500 mt-0.5">
                      {alt.sets} sets · {alt.repsTarget} reps
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <span className="font-mono text-xs text-stone-600 uppercase">
                      {alt.muscleGroup}
                    </span>
                    {isSelected && (
                      <span className="text-orange-500 text-xs">&#10003;</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Feedback */}
        {feedback && (
          <p className="font-mono text-xs text-orange-400 mt-3 shrink-0">{feedback}</p>
        )}

        {/* Off-schedule manual-swap warning — armed after first permanent-swap tap */}
        {offSchedule && swapArmed && selected && onSwapPermanent && (
          <div className="mt-3 shrink-0">
            <ManualSwapWarning
              confirmArmed={swapArmed}
              onConfirm={() => void doPermanentSwap()}
              onCancel={() => setSwapArmed(false)}
            />
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-4 flex flex-col gap-2 shrink-0">
          {mode === "both" && (
            <button
              onClick={handleSwapToday}
              disabled={!selected}
              className="w-full px-4 py-3 bg-orange-500 text-black font-display tracking-widest text-sm uppercase disabled:opacity-40 disabled:cursor-not-allowed"
            >
              JUST TODAY
            </button>
          )}
          {onSwapPermanent && !(offSchedule && swapArmed) && (
            <button
              onClick={handleSwapPermanentClick}
              disabled={!selected || busy}
              className="w-full px-4 py-3 bg-stone-800 text-white font-display tracking-widest text-sm uppercase border border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy ? "SAVING..." : "SWAP PERMANENTLY IN PROGRAM"}
            </button>
          )}
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-stone-500 font-mono text-xs uppercase"
          >
            cancel
          </button>
        </div>
      </div>
    </div>
  );
}
