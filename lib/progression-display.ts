// lib/progression-display.ts — Pure helper for week-aware exercise display targets.
// No I/O. Fully unit-testable. Single source of truth for week → displayed
// sets/repsTarget/rir so ExerciseCard stays thin.

import { getPhaseForWeek, getDeloadProtocol } from "@/lib/phases";
import type { ProgramExercise } from "@/lib/program-v7";

export interface PhaseDisplayTargets {
  sets: number;
  repsTarget: string;
  rir: string;
}

/**
 * Resolve the displayed sets/repsTarget/rir for an exercise at a given
 * mesocycle week, applying the AI's per-phase progression when available
 * and falling back to the static exercise fields otherwise.
 *
 * Resolution order:
 * 1. If exercise.progression?.[phase.phase] exists → use its targets.
 * 2. Otherwise → use exercise.sets / exercise.repsTarget / exercise.rir.
 * 3. If phase.setMultiplier is defined (deload week 9) →
 *    sets = Math.max(1, Math.round(sets × setMultiplier)).
 * 4. If deload week AND no progression entry for "deload" →
 *    rir = String(getDeloadProtocol().rirOverride).
 *
 * SubstitutedWith (localSub) wins OVER this result — that override lives in
 * ExerciseCard, not here. This helper resolves the base program targets only.
 */
export function resolvePhaseTargets(
  exercise: ProgramExercise,
  week: number
): PhaseDisplayTargets {
  const phase = getPhaseForWeek(week);
  const phaseKey = phase.phase;

  // Determine if we have a structured progression entry for this phase
  const phaseEntry = exercise.progression?.[phaseKey];
  const isDeload = phaseKey === "deload";

  let sets: number;
  let repsTarget: string;
  let rir: string;

  if (phaseEntry !== undefined) {
    // Structured progression path: use per-phase targets
    sets = phaseEntry.sets;
    repsTarget = phaseEntry.repsTarget;
    rir = phaseEntry.rir;
  } else {
    // Fallback path: use static exercise fields (legacy programs, IS_PLACEHOLDER,
    // text-string-rir programs, any program without a progression column)
    sets = exercise.sets;
    repsTarget = exercise.repsTarget;
    rir = exercise.rir;

    // Deload RIR override when no progression entry supplies it explicitly
    if (isDeload) {
      rir = String(getDeloadProtocol().rirOverride);
    }
  }

  // Apply deload setMultiplier regardless of whether progression was present.
  // This is a global protocol (phases.ts:29 setMultiplier=0.5) applied at the
  // consumption layer. Fixes the existing ExerciseCard bug where deload week
  // ignored the multiplier (line 284 rendered full sets).
  if (phase.setMultiplier !== undefined) {
    sets = Math.max(1, Math.round(sets * phase.setMultiplier));
  }

  return { sets, repsTarget, rir };
}
