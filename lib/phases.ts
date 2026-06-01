// lib/phases.ts — Mesocycle phase rules (pure, no I/O)
// Verbatim from ARCHITECT_PHASE_3.md with types from build spec.

export type Phase = "re-test" | "accumulation" | "build" | "peak" | "deload";

export interface PhaseRule {
  phase: Phase;
  compoundRir: number;
  isolationRir: number;
  allowRotation: boolean;
  rotationDay?: "mon" | "tue" | "fri";
  label: string;
  loadMultiplier?: number;
  setMultiplier?: number;
}

// Week 1–9 → phase rule.
// Phase names reconciled with build spec ("re-test" for week 1) and
// ARCHITECT_PHASE_3.md PHASE_RULES table.
export const PHASE_RULES: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, PhaseRule> = {
  1: { phase: "re-test",      compoundRir: 2, isolationRir: 1, allowRotation: false, label: "Re-test" },
  2: { phase: "accumulation", compoundRir: 2, isolationRir: 1, allowRotation: true,  rotationDay: "mon", label: "Accumulation" },
  3: { phase: "build",        compoundRir: 1, isolationRir: 1, allowRotation: true,  rotationDay: "tue", label: "Build" },
  4: { phase: "build",        compoundRir: 1, isolationRir: 1, allowRotation: true,  rotationDay: "fri", label: "Build" },
  5: { phase: "build",        compoundRir: 1, isolationRir: 0, allowRotation: false, label: "Build" },
  6: { phase: "peak",         compoundRir: 0, isolationRir: 0, allowRotation: false, label: "Peak" },
  7: { phase: "peak",         compoundRir: 0, isolationRir: 0, allowRotation: false, label: "Peak" },
  8: { phase: "peak",         compoundRir: 0, isolationRir: 0, allowRotation: false, label: "Peak" },
  9: { phase: "deload",       compoundRir: 4, isolationRir: 4, allowRotation: false, label: "Deload", loadMultiplier: 0.5, setMultiplier: 0.5 },
};

/**
 * Returns the PhaseRule for the given mesocycle week (1–9).
 */
export function getPhaseForWeek(week: number): PhaseRule {
  const key = week as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  return PHASE_RULES[key];
}

/**
 * Client-side Sunday-rollover week advance.
 * Returns true when the current week should advance.
 *
 * Rule (V10 — no server-side TZ):
 *   Advance when today is Sunday (getDay() === 0) in browser local TZ
 *   AND weekStartedAt was at least 6 days ago (i.e. the week has actually
 *   been running — guards against a weekStartedAt that itself is a Sunday).
 *
 * Mirror of lib/program-v7.ts:138-145 pattern (new Date().getDay()).
 */
export function shouldAdvanceWeek(
  mesocycle: { weekStartedAt: Date },
  today: Date
): boolean {
  // Sunday in browser local TZ
  if (today.getDay() !== 0) return false;

  // Ensure at least 6 days have elapsed since the week started
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysSinceStart = Math.floor(
    (today.getTime() - mesocycle.weekStartedAt.getTime()) / msPerDay
  );
  return daysSinceStart >= 6;
}

/**
 * Returns the deload week protocol multipliers.
 * Used by progression.ts and UI components for week-9 adjustments.
 */
export function getDeloadProtocol(): {
  loadMultiplier: number;
  setMultiplier: number;
  rirOverride: number;
} {
  return { loadMultiplier: 0.5, setMultiplier: 0.5, rirOverride: 4 };
}
