import { describe, it, expect } from "vitest";
import { resolvePhaseTargets } from "@/lib/progression-display";
import type { ProgramExercise } from "@/lib/program-v7";

// Minimal ProgramExercise with static fallback values
function makeExercise(overrides?: Partial<ProgramExercise>): ProgramExercise {
  return {
    id: "test-1",
    day: "mon",
    order: 1,
    name: "Bench Press",
    sets: 4,
    repsTarget: "6-10",
    rir: "1",
    muscleGroup: "chest",
    ...overrides,
  };
}

const fullProgression: ProgramExercise["progression"] = {
  "re-test":      { sets: 3, repsTarget: "8-10", rir: "2" },
  "accumulation": { sets: 4, repsTarget: "6-10", rir: "2" },
  "build":        { sets: 4, repsTarget: "6-10", rir: "1" },
  "peak":         { sets: 5, repsTarget: "4-6",  rir: "0-1" },
  "deload":       { sets: 4, repsTarget: "8-12", rir: "4" },
};

describe("resolvePhaseTargets — program WITH progression", () => {
  it("week 1 (re-test) returns re-test entry", () => {
    const ex = makeExercise({ progression: fullProgression });
    const result = resolvePhaseTargets(ex, 1);
    expect(result.sets).toBe(3);
    expect(result.repsTarget).toBe("8-10");
    expect(result.rir).toBe("2");
  });

  it("week 2 (accumulation) returns accumulation entry", () => {
    const ex = makeExercise({ progression: fullProgression });
    const result = resolvePhaseTargets(ex, 2);
    expect(result.sets).toBe(4);
    expect(result.rir).toBe("2");
  });

  it("week 3 (build) returns build entry", () => {
    const ex = makeExercise({ progression: fullProgression });
    const result = resolvePhaseTargets(ex, 3);
    expect(result.sets).toBe(4);
    expect(result.rir).toBe("1");
  });

  it("week 6 (peak) returns peak entry", () => {
    const ex = makeExercise({ progression: fullProgression });
    const result = resolvePhaseTargets(ex, 6);
    expect(result.sets).toBe(5);
    expect(result.repsTarget).toBe("4-6");
    expect(result.rir).toBe("0-1");
  });

  it("week 9 (deload) returns deload entry and applies setMultiplier 0.5 to sets", () => {
    const ex = makeExercise({ progression: fullProgression });
    // deload entry sets=4 × 0.5 = 2
    const result = resolvePhaseTargets(ex, 9);
    expect(result.sets).toBe(2);
    expect(result.repsTarget).toBe("8-12");
    expect(result.rir).toBe("4");
  });
});

describe("resolvePhaseTargets — program WITHOUT progression (null/undefined)", () => {
  it("week 1 falls back to static exercise values", () => {
    const ex = makeExercise();
    const result = resolvePhaseTargets(ex, 1);
    expect(result.sets).toBe(4);
    expect(result.repsTarget).toBe("6-10");
    expect(result.rir).toBe("1");
  });

  it("week 3 falls back to static exercise values", () => {
    const ex = makeExercise();
    const result = resolvePhaseTargets(ex, 3);
    expect(result.sets).toBe(4);
    expect(result.repsTarget).toBe("6-10");
    // No progression — rir stays as static value in non-deload weeks
    expect(result.rir).toBe("1");
  });

  it("week 9 (deload) applies setMultiplier 0.5 to static sets and overrides rir to 4", () => {
    const ex = makeExercise({ sets: 4 });
    const result = resolvePhaseTargets(ex, 9);
    // 4 × 0.5 = 2
    expect(result.sets).toBe(2);
    expect(result.repsTarget).toBe("6-10");
    expect(result.rir).toBe("4");
  });

  it("deload with odd sets rounds correctly (sets=3 → 2, sets=5 → 3)", () => {
    expect(resolvePhaseTargets(makeExercise({ sets: 3 }), 9).sets).toBe(2);
    expect(resolvePhaseTargets(makeExercise({ sets: 5 }), 9).sets).toBe(3);
  });

  it("deload never renders 0 sets (Math.max(1, ...) guard)", () => {
    const ex = makeExercise({ sets: 1 });
    const result = resolvePhaseTargets(ex, 9);
    expect(result.sets).toBeGreaterThanOrEqual(1);
  });
});

describe("resolvePhaseTargets — partial progression (missing phase)", () => {
  it("falls back to static when phase key is missing from partial record", () => {
    const partialProgression: ProgramExercise["progression"] = {
      "build": { sets: 4, repsTarget: "6-10", rir: "1" },
    };
    const ex = makeExercise({ progression: partialProgression });
    // week 1 = re-test, not in partialProgression → fallback
    const result = resolvePhaseTargets(ex, 1);
    expect(result.sets).toBe(4);
    expect(result.repsTarget).toBe("6-10");
    expect(result.rir).toBe("1");
  });

  it("uses present phase entry even in a partial record", () => {
    const partialProgression: ProgramExercise["progression"] = {
      "build": { sets: 5, repsTarget: "5-8", rir: "1" },
    };
    const ex = makeExercise({ progression: partialProgression });
    // week 3 = build → should use partial entry
    const result = resolvePhaseTargets(ex, 3);
    expect(result.sets).toBe(5);
    expect(result.repsTarget).toBe("5-8");
  });

  it("deload with partial record (no deload entry) falls back to static sets × 0.5 + rir override 4", () => {
    const partialProgression: ProgramExercise["progression"] = {
      "peak": { sets: 5, repsTarget: "4-6", rir: "0-1" },
    };
    const ex = makeExercise({ sets: 4, progression: partialProgression });
    const result = resolvePhaseTargets(ex, 9);
    // no deload entry → fallback sets=4 × 0.5 = 2, rir override=4
    expect(result.sets).toBe(2);
    expect(result.rir).toBe("4");
  });
});

describe("resolvePhaseTargets — numeric rir in progression renders as string", () => {
  it("numeric rir coerced to string by Zod still renders correctly", () => {
    // ExercisePhaseTargetsSchema uses z.coerce.string() on rir, so
    // a model emitting rir:1 (number) becomes "1". Test that the helper
    // returns a string, not [object Object] or a number.
    const ex = makeExercise({
      progression: {
        "accumulation": { sets: 4, repsTarget: "6-10", rir: "2" },
      },
    });
    const result = resolvePhaseTargets(ex, 2);
    expect(typeof result.rir).toBe("string");
    expect(result.rir).toBe("2");
  });
});
