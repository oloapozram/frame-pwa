// Pure function — no I/O, fully unit-testable.
// Computes a verdict from weight history, BF analysis ranges, and the gap assessment.

import type { WeightEntry } from "@/lib/weight-math";

export type VerdictKind = "on-pace" | "ahead" | "behind" | "divergent" | "early-days";

export type BfRangeEntry = {
  date: string; // YYYY-MM-DD
  bfRange: [number, number]; // [low, high] tuple from physique_analyses.analysis->currentBodyFatRange
};

export type GapSummary = {
  weightDelta: number;   // kg — negative means fat loss goal
  fatDelta: number;      // % BF delta
  leanMassDelta: number;
  estimatedMonths: number;
};

export type VerdictInput = {
  weights: WeightEntry[];
  bfRanges: BfRangeEntry[];
  gap: GapSummary;
  weeksElapsed: number;
};

export type VerdictDeltas = {
  trendWeightKgPerWeek: number | null;
  trendBf: number | null; // % BF per week, null when <2 BF points
  weeksOffset: number;    // negative = ahead, positive = behind
};

export type DivergentRange = {
  startDate: string;
  endDate: string;
} | null;

export type VerdictResult = {
  verdict: VerdictKind;
  deltas: VerdictDeltas;
  divergentRange: DivergentRange;
};

// ── Linear regression helpers ─────────────────────────────────────────────────

type Point = { x: number; y: number };

/**
 * Simple OLS slope: dy/dx across the provided points.
 * Returns null if fewer than 2 points.
 */
function slope(points: Point[]): number | null {
  if (points.length < 2) return null;
  const n = points.length;
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumX2 = points.reduce((s, p) => s + p.x * p.x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (denom === 0) return 0;
  return (n * sumXY - sumX * sumY) / denom;
}

function dateToDay(dateStr: string): number {
  return Math.floor(new Date(dateStr).getTime() / 86_400_000);
}

// ── Main export ───────────────────────────────────────────────────────────────

export function computeVerdict(input: VerdictInput): VerdictResult {
  const { weights, bfRanges, gap, weeksElapsed } = input;

  const earlyResult: VerdictResult = {
    verdict: "early-days",
    deltas: { trendWeightKgPerWeek: null, trendBf: null, weeksOffset: 0 },
    divergentRange: null,
  };

  // Hard floor: need ≥4 weight entries for any meaningful verdict
  if (weights.length < 4) return earlyResult;

  // Sort ascending
  const sortedW = [...weights].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Weight slope in kg/day
  const wPoints: Point[] = sortedW.map((e) => ({
    x: dateToDay(e.date),
    y: e.weight,
  }));
  const wSlopePerDay = slope(wPoints);
  if (wSlopePerDay === null) return earlyResult;

  const trendWeightKgPerWeek = wSlopePerDay * 7;

  // BF slope (optional — used for additional signal but not gating)
  let trendBf: number | null = null;
  if (bfRanges.length >= 2) {
    const sortedBf = [...bfRanges].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const bfPoints: Point[] = sortedBf.map((e) => ({
      x: dateToDay(e.date),
      y: (e.bfRange[0] + e.bfRange[1]) / 2, // midpoint
    }));
    const bfSlopePerDay = slope(bfPoints);
    if (bfSlopePerDay !== null) {
      trendBf = bfSlopePerDay * 7;
    }
  }

  // Goal direction: are we trying to lose or gain weight?
  const goalDirection = gap.weightDelta < 0 ? -1 : 1; // -1 = lose, +1 = gain

  // Detect divergence: wrong direction for ≥6 consecutive weeks (42 days)
  // We look at the last 6 weeks of weight data.
  const sixWeeksAgo = new Date(sortedW[sortedW.length - 1].date);
  sixWeeksAgo.setDate(sixWeeksAgo.getDate() - 42);
  const recentWeights = sortedW.filter(
    (e) => new Date(e.date) >= sixWeeksAgo
  );

  let divergentRange: DivergentRange = null;

  if (recentWeights.length >= 4) {
    const recentPoints: Point[] = recentWeights.map((e) => ({
      x: dateToDay(e.date),
      y: e.weight,
    }));
    const recentSlope = slope(recentPoints);
    // "Wrong direction" = slope sign opposes goalDirection
    // goalDirection = -1 (lose): divergent when slope > +threshold (gaining)
    // goalDirection = +1 (gain): divergent when slope < -threshold (losing)
    // In both cases: (recentSlope * goalDirection) < -threshold
    if (recentSlope !== null && recentSlope * goalDirection < -0.005) {
      divergentRange = {
        startDate: recentWeights[0].date,
        endDate: recentWeights[recentWeights.length - 1].date,
      };
    }
  }

  if (divergentRange) {
    return {
      verdict: "divergent",
      deltas: { trendWeightKgPerWeek, trendBf, weeksOffset: 0 },
      divergentRange,
    };
  }

  // Project completion date
  // weightDelta = total kg to change. trendWeightKgPerWeek is the weekly rate.
  // weeksToGoal = weightDelta / trendWeightKgPerWeek
  const deadlineWeeks = gap.estimatedMonths * (365.25 / 7 / 12);

  let weeksOffset = 0;

  if (Math.abs(trendWeightKgPerWeek) < 0.001) {
    // Effectively flat — treat as behind
    weeksOffset = deadlineWeeks; // max behind
  } else {
    const projectedWeeks = gap.weightDelta / trendWeightKgPerWeek;
    const remainingGoalWeeks = projectedWeeks - weeksElapsed;
    const remainingDeadlineWeeks = deadlineWeeks - weeksElapsed;
    weeksOffset = remainingGoalWeeks - remainingDeadlineWeeks;
  }

  // Tolerance: ±15% of timeline in weeks
  const tolerance = deadlineWeeks * 0.15;

  let verdict: VerdictKind;
  if (weeksOffset < -tolerance) {
    verdict = "ahead";
  } else if (weeksOffset > tolerance) {
    verdict = "behind";
  } else {
    verdict = "on-pace";
  }

  return {
    verdict,
    deltas: { trendWeightKgPerWeek, trendBf, weeksOffset },
    divergentRange: null,
  };
}
