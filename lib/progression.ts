// lib/progression.ts — Load progression + auto-regulation (pure, no I/O)

import { type PhaseRule, getDeloadProtocol } from "@/lib/phases";

/** Minimal set-log shape required by progression functions. */
export interface ProgressionSetLog {
  weight: number;
  reps: number;
  rir: number;
  setNumber: number;
  done: boolean;
}

/** Baseline stored in progression_rules table (camelCase mirror of DB cols). */
export interface ProgressionBaseline {
  currentBaselineWeight: number;
  currentBaselineReps: number;
}

export interface SuggestedLoad {
  suggestedWeight: number;
  suggestedReps: number;
  reason: string;
}

export interface AutoRegResult {
  shouldFire: boolean;
  suggestedDrop?: number;
}

/**
 * Compute suggested weight + reps for the next session.
 *
 * Rules:
 * - Week 9 (deload): halve baseline weight regardless of last session.
 * - No last session (null or week-1 empty): return baseline as-is with
 *   "first session / re-test" reason.
 * - Last session hit top of rep range at target RIR (rir ≤ phase.compoundRir):
 *   → suggest baseline + 2.5 kg.
 * - Otherwise: hold at baseline weight.
 */
export function computeSuggestedLoad(
  lastSetLog: ProgressionSetLog | null,
  baseline: ProgressionBaseline,
  phase: PhaseRule
): SuggestedLoad {
  const suggestedReps = baseline.currentBaselineReps;

  // Deload override: always halve, regardless of last session
  if (phase.phase === "deload") {
    const deload = getDeloadProtocol();
    return {
      suggestedWeight: baseline.currentBaselineWeight * deload.loadMultiplier,
      suggestedReps,
      reason: "Deload week: 50% load",
    };
  }

  // Empty state: no last session data
  if (!lastSetLog || baseline.currentBaselineWeight === 0) {
    return {
      suggestedWeight: baseline.currentBaselineWeight,
      suggestedReps,
      reason: "First session — no data yet. Log what you lift today; suggestions start next week.",
    };
  }

  // Progression check:
  // "Top of range × all sets at target RIR" — we check last set's RIR ≤ phase target
  // AND the set was completed (done=true).
  // We use compoundRir as the target (caller can pass phase for compound or isolation).
  const targetRir = phase.compoundRir;
  const hitTarget = lastSetLog.done && lastSetLog.rir <= targetRir;

  if (hitTarget) {
    return {
      suggestedWeight: baseline.currentBaselineWeight + 2.5,
      suggestedReps,
      reason: "Top of range at target RIR — progression +2.5kg",
    };
  }

  return {
    suggestedWeight: baseline.currentBaselineWeight,
    suggestedReps,
    reason: "Hold: last session did not hit top of range at target RIR",
  };
}

/**
 * Detect auto-regulation trigger.
 *
 * Fires ONLY on set #1 (Q-B locked decision).
 * Fires when actual weight < 80% of prescribed load.
 * Suggested drop = prescribed * 0.875 (-12.5% per product spec).
 */
export function detectAutoRegulation(
  firstSetLog: ProgressionSetLog,
  prescribedLoad: number
): AutoRegResult {
  // Only fires on set #1
  if (firstSetLog.setNumber !== 1) {
    return { shouldFire: false };
  }

  // No prescribed load — can't evaluate
  if (!prescribedLoad || prescribedLoad <= 0) {
    return { shouldFire: false };
  }

  const threshold = prescribedLoad * 0.8;

  if (firstSetLog.weight < threshold) {
    return {
      shouldFire: true,
      suggestedDrop: prescribedLoad * 0.875,
    };
  }

  return { shouldFire: false };
}
