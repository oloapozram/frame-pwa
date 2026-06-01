// lib/rotation.ts — Scheduled exercise rotation (pure schedule logic + thin persist wrapper)
//
// Rotation schedule (locked product spec):
//   week 2 → Monday, week 3 → Tuesday, week 4 → Friday.
// No rotation on week 1 (re-test) or weeks 5-9.
// Mirrors PHASE_RULES.rotationDay in lib/phases.ts, but keyed by week so the
// caller doesn't need the full PhaseRule to ask "is a rotation due today?".

import pool, { type AlternativeExercise } from "@/lib/exercise-alternatives";

export type DayKey = "mon" | "tue" | "thu" | "fri";

/** A rotation already recorded on a mesocycle (mirrors Mesocycle.rotationsCompleted). */
export interface CompletedRotation {
  week: number;
  exerciseId: string;
  newExerciseId: string;
}

/** Minimal mesocycle shape needed for rotation scheduling. */
export interface RotationMesocycle {
  id: string;
  currentWeek: number;
  rotationsCompleted: CompletedRotation[];
}

/** Minimal exercise shape needed to pick the day's rotation target. */
export interface RotationExercise {
  id: string;
  muscleGroup: string;
  order: number;
}

export interface RotationDue {
  exerciseId: string;
  dayKey: DayKey;
  weekNumber: number;
}

/** Week → scheduled rotation day. Weeks not present here have no rotation. */
const ROTATION_SCHEDULE: Record<number, DayKey> = {
  2: "mon",
  3: "tue",
  4: "fri",
};

/**
 * Returns the rotation due for the given mesocycle week + day, or null.
 *
 * Returns null when:
 *  - the week has no scheduled rotation (week 1, weeks 5-9),
 *  - dayKey is not the scheduled day for this week,
 *  - the day has no exercises,
 *  - this week's rotation is already in rotations_completed.
 *
 * Target exercise = the primary (lowest `order`) exercise of the day.
 */
export function nextRotationDue(
  meso: RotationMesocycle,
  dayKey: DayKey,
  dayExercises: RotationExercise[]
): RotationDue | null {
  const scheduledDay = ROTATION_SCHEDULE[meso.currentWeek];
  if (!scheduledDay || scheduledDay !== dayKey) return null;

  if (dayExercises.length === 0) return null;

  // Don't re-prompt a rotation already recorded for this week.
  const alreadyDone = meso.rotationsCompleted.some(
    (r) => r.week === meso.currentWeek
  );
  if (alreadyDone) return null;

  // Primary compound = lowest order.
  const primary = dayExercises.reduce((a, b) => (a.order <= b.order ? a : b));

  return {
    exerciseId: primary.id,
    dayKey,
    weekNumber: meso.currentWeek,
  };
}

/**
 * Rotation-pool alternatives for an exercise's muscle group, in
 * similarity-to-original order.
 *
 * Reuses the static pool from exercise-alternatives.ts whose LISTING ORDER
 * encodes similarity-to-original (closest variant first). We read the default
 * export (raw pool) rather than getAlternatives(), which re-sorts alphabetically
 * and would lose that ordering.
 */
export function rotationPool(muscleGroup: string): AlternativeExercise[] {
  return (pool[muscleGroup] ?? []).slice();
}
