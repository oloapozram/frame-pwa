// lib/cycle-stats.ts — pure aggregation for the CYCLE dashboard.
// No I/O, no React. Unit-testable. Components stay thin and call these.

export interface CycleLog {
  exerciseId: string;
  weight: number;
  reps: number;
  done: boolean;
  date: string; // ISO yyyy-mm-dd
}

export interface CycleExercise {
  id: string;
  name: string;
  muscleGroup: string;
}

export interface MuscleVolume {
  muscleGroup: string;
  volume: number;
}

export interface TopLift {
  exerciseId: string;
  name: string;
  best1RM: number;
}

export interface WeekVolume {
  week: number;
  volume: number;
}

export interface TrendLift {
  exerciseId: string;
  name: string;
}

/** One chart row: { week, [exerciseId]: best e1RM that week | null }. */
export type TrendPoint = { week: number } & Record<string, number | null>;

export interface TopLiftTrend {
  lifts: TrendLift[];
  points: TrendPoint[];
}

const MESOCYCLE_WEEKS = 9; // 8 build + 1 deload, per PHASE_RULES

/** Epley estimated 1RM: weight × (1 + reps/30). Single rep returns weight. */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/**
 * Total volume (Σ weight×reps of done sets) per muscle group.
 * Sorted by volume descending. Empty logs → empty array.
 */
export function volumeByMuscle(
  logs: CycleLog[],
  exercises: CycleExercise[]
): MuscleVolume[] {
  const muscleOf = new Map(exercises.map((e) => [e.id, e.muscleGroup]));
  const totals = new Map<string, number>();

  for (const l of logs) {
    if (!l.done) continue;
    const muscle = muscleOf.get(l.exerciseId);
    if (!muscle) continue; // exercise not in the active program — skip
    totals.set(muscle, (totals.get(muscle) ?? 0) + l.weight * l.reps);
  }

  return Array.from(totals.entries())
    .map(([muscleGroup, volume]) => ({ muscleGroup, volume }))
    .sort((a, b) => b.volume - a.volume);
}

/**
 * Best estimated-1RM per exercise across done sets, sorted descending.
 * Pass `limit` to cap to the top N lifts. Empty logs → empty array.
 */
export function topLifts(
  logs: CycleLog[],
  exercises: CycleExercise[],
  limit?: number
): TopLift[] {
  const nameOf = new Map(exercises.map((e) => [e.id, e.name]));
  const best = new Map<string, number>();

  for (const l of logs) {
    if (!l.done) continue;
    if (!nameOf.has(l.exerciseId)) continue;
    const e1rm = estimate1RM(l.weight, l.reps);
    if (e1rm > (best.get(l.exerciseId) ?? -Infinity)) {
      best.set(l.exerciseId, e1rm);
    }
  }

  const result: TopLift[] = Array.from(best.entries())
    .map(([exerciseId, best1RM]) => ({
      exerciseId,
      name: nameOf.get(exerciseId) ?? exerciseId,
      best1RM,
    }))
    .sort((a, b) => b.best1RM - a.best1RM);

  return limit != null ? result.slice(0, limit) : result;
}

/**
 * Zero-based week index (0-8) for an ISO date relative to mesocycle start.
 * Parses both dates as LOCAL midnight (no "Z") so week bucketing agrees with
 * the app's local-Sunday week advancement (phases.ts shouldAdvanceWeek) —
 * otherwise non-UTC users see an off-by-one week on the timeline chart.
 */
function weekIndexFor(date: string, startDate: string): number {
  const start = new Date(startDate + "T00:00:00").getTime();
  const d = new Date(date + "T00:00:00").getTime();
  const days = Math.floor((d - start) / (24 * 60 * 60 * 1000));
  return Math.floor(days / 7);
}

/**
 * Done-set volume bucketed into the 9 mesocycle weeks (1-indexed).
 * Always returns 9 buckets, zero-filled — sparse/empty data renders clean.
 * Logs outside the 9-week window are ignored.
 */
export function weeklyVolume(
  logs: CycleLog[],
  startDate: string
): WeekVolume[] {
  const buckets: WeekVolume[] = Array.from({ length: MESOCYCLE_WEEKS }, (_, i) => ({
    week: i + 1,
    volume: 0,
  }));

  for (const l of logs) {
    if (!l.done) continue;
    const idx = weekIndexFor(l.date, startDate);
    if (idx < 0 || idx >= MESOCYCLE_WEEKS) continue;
    buckets[idx].volume += l.weight * l.reps;
  }

  return buckets;
}

/**
 * Best estimated-1RM per week for the top N lifts (chosen via topLifts).
 * Recharts-ready: one point per the 9 mesocycle weeks; each lift column is null
 * for weeks with no done set so the line connects across gaps cleanly.
 * The mesocycle start is inferred from the earliest done set when not given,
 * keeping the chart correct even before a mesocycle row exists.
 */
export function topLiftTrend(
  logs: CycleLog[],
  exercises: CycleExercise[],
  limit = 3,
  startDate?: string
): TopLiftTrend {
  const top = topLifts(logs, exercises, limit);
  const lifts: TrendLift[] = top.map((t) => ({
    exerciseId: t.exerciseId,
    name: t.name,
  }));
  const liftIds = new Set(lifts.map((l) => l.exerciseId));

  const points: TrendPoint[] = Array.from({ length: MESOCYCLE_WEEKS }, (_, i) => {
    const point: TrendPoint = { week: i + 1 };
    for (const l of lifts) point[l.exerciseId] = null;
    return point;
  });

  const doneLiftLogs = logs.filter((l) => l.done && liftIds.has(l.exerciseId));
  if (doneLiftLogs.length === 0) return { lifts, points };

  const start =
    startDate ??
    doneLiftLogs.reduce((min, l) => (l.date < min ? l.date : min), doneLiftLogs[0].date);

  for (const l of doneLiftLogs) {
    const idx = weekIndexFor(l.date, start);
    if (idx < 0 || idx >= MESOCYCLE_WEEKS) continue;
    const e1rm = estimate1RM(l.weight, l.reps);
    const current = points[idx][l.exerciseId];
    if (current == null || e1rm > current) {
      points[idx][l.exerciseId] = e1rm;
    }
  }

  return { lifts, points };
}
