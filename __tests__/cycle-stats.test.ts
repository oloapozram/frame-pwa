import { describe, it, expect } from "vitest";
import {
  volumeByMuscle,
  topLifts,
  topLiftTrend,
  weeklyVolume,
  estimate1RM,
  type CycleLog,
  type CycleExercise,
} from "@/lib/cycle-stats";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const exercises: CycleExercise[] = [
  { id: "mon-1-bench", name: "Bench", muscleGroup: "chest" },
  { id: "mon-2-pulldown", name: "Pulldown", muscleGroup: "back" },
  { id: "tue-1-squat", name: "Squat", muscleGroup: "quads" },
];

function log(
  exerciseId: string,
  weight: number,
  reps: number,
  done: boolean,
  date = "2026-05-01"
): CycleLog {
  return { exerciseId, weight, reps, done, date };
}

// ── volumeByMuscle ──────────────────────────────────────────────────────────

describe("volumeByMuscle", () => {
  it("sums weight×reps of done sets, grouped by muscle", () => {
    const logs: CycleLog[] = [
      log("mon-1-bench", 100, 10, true), // 1000 chest
      log("mon-1-bench", 100, 8, true), //  800 chest
      log("mon-2-pulldown", 80, 10, true), // 800 back
      log("tue-1-squat", 200, 5, true), // 1000 quads
    ];
    const result = volumeByMuscle(logs, exercises);
    // sorted by volume desc: chest 1800, quads 1000, back 800
    expect(result).toEqual([
      { muscleGroup: "chest", volume: 1800 },
      { muscleGroup: "quads", volume: 1000 },
      { muscleGroup: "back", volume: 800 },
    ]);
  });

  it("excludes sets that are not done", () => {
    const logs: CycleLog[] = [
      log("mon-1-bench", 100, 10, true), // counts
      log("mon-1-bench", 100, 10, false), // ignored
    ];
    const result = volumeByMuscle(logs, exercises);
    expect(result).toEqual([{ muscleGroup: "chest", volume: 1000 }]);
  });

  it("returns empty array for empty logs (clean empty-state, no crash)", () => {
    expect(volumeByMuscle([], exercises)).toEqual([]);
  });

  it("ignores logs whose exerciseId is not in the exercise list", () => {
    const logs: CycleLog[] = [log("ghost-exercise", 100, 10, true)];
    expect(volumeByMuscle(logs, exercises)).toEqual([]);
  });

  it("sorts muscle groups by volume descending", () => {
    const logs: CycleLog[] = [
      log("mon-2-pulldown", 50, 10, true), // 500 back
      log("tue-1-squat", 200, 10, true), // 2000 quads
      log("mon-1-bench", 100, 10, true), // 1000 chest
    ];
    const result = volumeByMuscle(logs, exercises);
    expect(result.map((r) => r.muscleGroup)).toEqual(["quads", "chest", "back"]);
  });
});

// ── estimate1RM (Epley) ───────────────────────────────────────────────────────

describe("estimate1RM", () => {
  it("returns the weight unchanged for a single rep", () => {
    expect(estimate1RM(100, 1)).toBe(100);
  });

  it("applies Epley formula for multi-rep sets", () => {
    // Epley: w * (1 + reps/30) => 100 * (1 + 10/30) = 133.33
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 1);
  });

  it("returns 0 for zero reps", () => {
    expect(estimate1RM(100, 0)).toBe(0);
  });
});

// ── topLifts ──────────────────────────────────────────────────────────────────

describe("topLifts", () => {
  it("returns best estimated-1RM per exercise across done sets", () => {
    const logs: CycleLog[] = [
      log("tue-1-squat", 100, 5, true, "2026-05-01"), // e1RM 116.7
      log("tue-1-squat", 120, 3, true, "2026-05-08"), // e1RM 132.0  <- best
      log("mon-1-bench", 80, 8, true, "2026-05-01"), // e1RM 101.3
    ];
    const result = topLifts(logs, exercises);
    const squat = result.find((r) => r.exerciseId === "tue-1-squat");
    expect(squat?.name).toBe("Squat");
    expect(squat?.best1RM).toBeCloseTo(132.0, 1);
  });

  it("ignores not-done sets", () => {
    const logs: CycleLog[] = [
      log("tue-1-squat", 200, 5, false), // ignored
      log("tue-1-squat", 100, 5, true), // counts
    ];
    const result = topLifts(logs, exercises);
    expect(result.find((r) => r.exerciseId === "tue-1-squat")?.best1RM).toBeCloseTo(
      116.67,
      1
    );
  });

  it("returns empty array for empty logs", () => {
    expect(topLifts([], exercises)).toEqual([]);
  });

  it("sorts by best1RM descending and limits to top N when given", () => {
    const logs: CycleLog[] = [
      log("mon-1-bench", 60, 1, true), // 60
      log("mon-2-pulldown", 80, 1, true), // 80
      log("tue-1-squat", 200, 1, true), // 200
    ];
    const result = topLifts(logs, exercises, 2);
    expect(result.map((r) => r.exerciseId)).toEqual(["tue-1-squat", "mon-2-pulldown"]);
  });
});

// ── weeklyVolume ──────────────────────────────────────────────────────────────

describe("weeklyVolume", () => {
  it("buckets total done-set volume by mesocycle week", () => {
    const start = "2026-05-04"; // a Monday — week 1 start
    const logs: CycleLog[] = [
      log("mon-1-bench", 100, 10, true, "2026-05-04"), // week 1: 1000
      log("tue-1-squat", 100, 10, true, "2026-05-12"), // week 2: 1000
      log("mon-1-bench", 100, 5, true, "2026-05-12"), // week 2: +500
    ];
    const result = weeklyVolume(logs, start);
    expect(result.find((w) => w.week === 1)?.volume).toBe(1000);
    expect(result.find((w) => w.week === 2)?.volume).toBe(1500);
  });

  it("returns 9 week buckets (8 build + 1 deload), zero-filled for empty data", () => {
    const result = weeklyVolume([], "2026-05-04");
    expect(result).toHaveLength(9);
    expect(result.every((w) => w.volume === 0)).toBe(true);
    expect(result.map((w) => w.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("ignores not-done sets", () => {
    const result = weeklyVolume(
      [log("mon-1-bench", 100, 10, false, "2026-05-04")],
      "2026-05-04"
    );
    expect(result.find((w) => w.week === 1)?.volume).toBe(0);
  });
});

// ── topLiftTrend ──────────────────────────────────────────────────────────────

describe("topLiftTrend", () => {
  const start = "2026-05-04"; // Monday, week 1

  it("returns one series per top lift with best e1RM per week", () => {
    const logs: CycleLog[] = [
      log("tue-1-squat", 100, 1, true, "2026-05-04"), // wk1: 100
      log("tue-1-squat", 110, 1, true, "2026-05-12"), // wk2: 110
    ];
    const { lifts, points } = topLiftTrend(logs, exercises, 1);
    expect(lifts).toEqual([{ exerciseId: "tue-1-squat", name: "Squat" }]);
    expect(points.find((p) => p.week === 1)?.["tue-1-squat"]).toBeCloseTo(100, 1);
    expect(points.find((p) => p.week === 2)?.["tue-1-squat"]).toBeCloseTo(110, 1);
  });

  it("leaves weeks with no done set for a lift as null (gaps render clean)", () => {
    const logs: CycleLog[] = [log("tue-1-squat", 100, 1, true, "2026-05-04")];
    const { points } = topLiftTrend(logs, exercises, 1);
    expect(points.find((p) => p.week === 1)?.["tue-1-squat"]).toBeCloseTo(100, 1);
    expect(points.find((p) => p.week === 2)?.["tue-1-squat"]).toBeNull();
  });

  it("returns empty lifts and 9 zero-data week points for empty logs", () => {
    const { lifts, points } = topLiftTrend([], exercises, 3);
    expect(lifts).toEqual([]);
    expect(points).toHaveLength(9);
  });
});
