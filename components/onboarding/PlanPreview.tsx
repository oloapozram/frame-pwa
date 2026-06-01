"use client";

import { useState } from "react";
import type { GeneratedProgramData } from "@/lib/ai/types";
import type { AlternativeExercise } from "@/lib/exercise-alternatives";
import ExerciseSwapModal from "./ExerciseSwapModal";

interface PlanPreviewProps {
  program: GeneratedProgramData;
  /** Called when user swaps an exercise in a session. */
  onExerciseSwap: (
    sessionId: string,
    exerciseOrder: number,
    alt: AlternativeExercise
  ) => void;
}

interface SwapTarget {
  sessionId: string;
  exerciseOrder: number;
  exerciseName: string;
  muscleGroup: string;
  exerciseId?: string;
}

export default function PlanPreview({ program, onExerciseSwap }: PlanPreviewProps) {
  const [expandedSession, setExpandedSession] = useState<string | null>(
    program.sessions[0]?.id ?? null
  );
  const [swapTarget, setSwapTarget] = useState<SwapTarget | null>(null);

  // Map sessionId → day for stable per-card data-exercise-day attrs (e2e selectors).
  // Falls back to session.day when schedule entry missing.
  const sessionDayMap = new Map<string, string | undefined>(
    program.sessions.map((s) => [
      s.id,
      program.schedule.find((sc) => sc.sessionId === s.id)?.day ?? s.day,
    ])
  );

  function toggleSession(id: string) {
    setExpandedSession((prev) => (prev === id ? null : id));
  }

  function handleSwap(alt: AlternativeExercise) {
    if (!swapTarget) return;
    onExerciseSwap(swapTarget.sessionId, swapTarget.exerciseOrder, alt);
  }

  return (
    <div className="space-y-4 px-4 pb-8">
      {/* Help text */}
      <div className="bg-stone-900 border border-stone-800 p-4">
        <p className="font-mono text-xs text-stone-400 leading-relaxed">
          Don&apos;t have a machine listed? Tap any exercise to swap it for an
          alternative that hits the same muscle. The rotation pool covers most
          equipment situations — there&apos;s almost always a substitute.
        </p>
      </div>

      {/* Split + schedule summary */}
      <div className="bg-stone-900 border border-stone-800 p-4">
        <p className="font-display tracking-widest text-xs text-stone-500 uppercase mb-1">
          Split
        </p>
        <p className="font-display tracking-widest text-xl text-stone-100 uppercase">
          {program.splitType}
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {program.schedule.map((s) => (
            <span
              key={s.day}
              className="font-display tracking-widest text-xs text-brand uppercase bg-stone-800 px-2 py-1"
            >
              {s.day.toUpperCase()}
            </span>
          ))}
        </div>
      </div>

      {/* Session cards */}
      {program.sessions.map((session) => {
        const isExpanded = expandedSession === session.id;
        const sessionDay = sessionDayMap.get(session.id);
        return (
          <div
            key={session.id}
            className="bg-stone-900 border border-stone-800"
            data-testid="plan-session"
            data-session-id={session.id}
            data-session-day={sessionDay}
          >
            {/* Session header — tap to expand */}
            <button
              type="button"
              onClick={() => toggleSession(session.id)}
              data-testid="plan-session-toggle"
              className="w-full flex items-center justify-between p-4 text-left"
            >
              <div>
                <p className="font-display text-2xl tracking-widest text-brand uppercase">
                  {session.name}
                </p>
                <p className="font-mono text-xs text-stone-500 mt-0.5">
                  {session.exercises.length} exercises
                </p>
              </div>
              <span className="font-display text-xs text-stone-500 uppercase">
                {isExpanded ? "▲" : "▼"}
              </span>
            </button>

            {/* Exercises */}
            {isExpanded && (
              <div className="border-t border-stone-800 divide-y divide-stone-800">
                {session.exercises.map((ex) => (
                  <div
                    key={`${session.id}-${ex.order}`}
                    data-testid="exercise-card"
                    data-exercise-name={ex.name}
                    data-exercise-order={ex.order}
                    data-exercise-day={sessionDay}
                    className="flex items-center justify-between px-4 py-3 gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-display tracking-widest text-sm text-stone-100 uppercase truncate">
                        {ex.name}
                      </p>
                      <p className="font-mono text-xs text-stone-500 mt-0.5">
                        {ex.sets} sets · {ex.repsTarget} reps · {ex.rir} RIR
                        {ex.muscleGroup && (
                          <span className="ml-2 text-stone-600">
                            [{ex.muscleGroup}]
                          </span>
                        )}
                      </p>
                      {ex.notes && (
                        <p className="font-mono text-xs text-stone-600 mt-0.5 leading-relaxed">
                          {ex.notes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSwapTarget({
                          sessionId: session.id,
                          exerciseOrder: ex.order,
                          exerciseName: ex.name,
                          muscleGroup: ex.muscleGroup,
                        })
                      }
                      data-testid="exercise-card-cta"
                      className="shrink-0 font-display tracking-widest text-xs text-stone-400 uppercase border border-stone-700 px-2 py-1 hover:border-amber-500 hover:text-amber-500 transition-colors"
                    >
                      Sub
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Swap modal */}
      {swapTarget && (
        <ExerciseSwapModal
          exerciseName={swapTarget.exerciseName}
          muscleGroup={swapTarget.muscleGroup}
          currentExerciseId={swapTarget.exerciseId}
          onClose={() => setSwapTarget(null)}
          onSwap={handleSwap}
        />
      )}
    </div>
  );
}
