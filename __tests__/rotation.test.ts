import { describe, it, expect } from "vitest";
import { nextRotationDue, type RotationMesocycle, type RotationExercise } from "@/lib/rotation";

/** Build a minimal mesocycle for rotation tests. */
function makeMeso(
  currentWeek: number,
  rotationsCompleted: RotationMesocycle["rotationsCompleted"] = []
): RotationMesocycle {
  return {
    id: "meso-1",
    currentWeek,
    rotationsCompleted,
  };
}

/** A day's exercises, ordered (order asc) — first is the primary compound. */
const monExercises: RotationExercise[] = [
  { id: "ex-mon-1", muscleGroup: "chest", order: 1 },
  { id: "ex-mon-2", muscleGroup: "back", order: 2 },
];
const tueExercises: RotationExercise[] = [
  { id: "ex-tue-1", muscleGroup: "quads", order: 1 },
];
const friExercises: RotationExercise[] = [
  { id: "ex-fri-1", muscleGroup: "posterior-chain", order: 1 },
];

describe("nextRotationDue — schedule", () => {
  it("returns null on week 1 (re-test, no rotation) for any day", () => {
    expect(nextRotationDue(makeMeso(1), "mon", monExercises)).toBeNull();
    expect(nextRotationDue(makeMeso(1), "tue", tueExercises)).toBeNull();
    expect(nextRotationDue(makeMeso(1), "fri", friExercises)).toBeNull();
  });

  it("returns a rotation on week 2 Monday", () => {
    const due = nextRotationDue(makeMeso(2), "mon", monExercises);
    expect(due).not.toBeNull();
    expect(due?.dayKey).toBe("mon");
    expect(due?.weekNumber).toBe(2);
  });

  it("targets the primary (lowest-order) exercise of the day", () => {
    const due = nextRotationDue(makeMeso(2), "mon", monExercises);
    expect(due?.exerciseId).toBe("ex-mon-1");
  });

  it("returns null on week 2 for a non-scheduled day (tue/fri/thu)", () => {
    expect(nextRotationDue(makeMeso(2), "tue", tueExercises)).toBeNull();
    expect(nextRotationDue(makeMeso(2), "fri", friExercises)).toBeNull();
    expect(nextRotationDue(makeMeso(2), "thu", [])).toBeNull();
  });

  it("returns a rotation on week 3 Tuesday", () => {
    const due = nextRotationDue(makeMeso(3), "tue", tueExercises);
    expect(due).not.toBeNull();
    expect(due?.dayKey).toBe("tue");
    expect(due?.weekNumber).toBe(3);
  });

  it("returns null on week 3 Monday (week-2 day, not week-3 day)", () => {
    expect(nextRotationDue(makeMeso(3), "mon", monExercises)).toBeNull();
  });

  it("returns a rotation on week 4 Friday", () => {
    const due = nextRotationDue(makeMeso(4), "fri", friExercises);
    expect(due).not.toBeNull();
    expect(due?.dayKey).toBe("fri");
    expect(due?.weekNumber).toBe(4);
  });

  it("returns null on week 4 Tuesday (week-3 day)", () => {
    expect(nextRotationDue(makeMeso(4), "tue", tueExercises)).toBeNull();
  });

  it("returns null on weeks 5-9 (no scheduled rotation)", () => {
    for (let w = 5; w <= 9; w++) {
      expect(nextRotationDue(makeMeso(w), "mon", monExercises)).toBeNull();
      expect(nextRotationDue(makeMeso(w), "tue", tueExercises)).toBeNull();
      expect(nextRotationDue(makeMeso(w), "fri", friExercises)).toBeNull();
    }
  });

  it("returns null on a scheduled week/day when the day has no exercises", () => {
    expect(nextRotationDue(makeMeso(2), "mon", [])).toBeNull();
  });
});

describe("nextRotationDue — already-completed guard", () => {
  it("returns null when the week's rotation is already in rotations_completed", () => {
    const completed = [{ week: 2, exerciseId: "ex-mon-1", newExerciseId: "alt-chest-2" }];
    expect(nextRotationDue(makeMeso(2, completed), "mon", monExercises)).toBeNull();
  });

  it("still fires when a DIFFERENT week's rotation is recorded", () => {
    // week-2 rotation done, now on week 3 tue — should still prompt
    const completed = [{ week: 2, exerciseId: "ex-mon-1", newExerciseId: "alt-chest-2" }];
    const due = nextRotationDue(makeMeso(3, completed), "tue", tueExercises);
    expect(due).not.toBeNull();
    expect(due?.weekNumber).toBe(3);
  });
});
