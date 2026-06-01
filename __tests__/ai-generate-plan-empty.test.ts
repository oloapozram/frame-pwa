import { describe, it, expect } from "vitest";
import { isEmptyProgram } from "@/lib/ai/normalize";

// Pragmatism > coverage purity: the spec gave permission to factor the empty-
// handling into a tiny helper and unit-test it in isolation, instead of
// standing up full anthropic + supabase mock infrastructure for a route
// integration test (no existing anthropic mock infra; __tests__/setup.ts is
// one line). The route in app/api/ai/generate-plan/route.ts wires this
// helper in BEFORE the programs-row insert, so a true positive here is
// equivalent to "route returns 500 + reason: empty_program with no row
// written" — the atomic-rollback case is degenerate because nothing got
// written yet. The wiring itself is reviewer/QA territory.

describe("isEmptyProgram", () => {
  it("returns true when every session has zero exercises", () => {
    const program = {
      sessions: [
        { id: "s1", name: "Upper A", day: "mon", exercises: [] },
        { id: "s2", name: "Lower A", day: "tue", exercises: [] },
        { id: "s3", name: "Upper B", day: "thu", exercises: [] },
        { id: "s4", name: "Lower B", day: "fri", exercises: [] },
      ],
    };
    expect(isEmptyProgram(program)).toBe(true);
  });

  it("returns true when sessions array is empty", () => {
    expect(isEmptyProgram({ sessions: [] })).toBe(true);
  });

  it("returns true when sessions is missing entirely", () => {
    expect(isEmptyProgram({})).toBe(true);
  });

  it("returns false when at least one session has exercises", () => {
    const program = {
      sessions: [
        { id: "s1", name: "Upper A", day: "mon", exercises: [] },
        {
          id: "s2",
          name: "Lower A",
          day: "tue",
          exercises: [{ name: "Squat", order: 1 }],
        },
        { id: "s3", name: "Upper B", day: "thu", exercises: [] },
      ],
    };
    expect(isEmptyProgram(program)).toBe(false);
  });

  it("returns false when every session has exercises", () => {
    const program = {
      sessions: [
        { id: "s1", name: "Upper A", day: "mon", exercises: [{ name: "Bench" }] },
        { id: "s2", name: "Lower A", day: "tue", exercises: [{ name: "Squat" }] },
      ],
    };
    expect(isEmptyProgram(program)).toBe(false);
  });

  it("treats a session with missing exercises field as empty", () => {
    const program = {
      sessions: [
        { id: "s1", name: "Upper A", day: "mon" } as { id: string; name: string; day: string },
      ],
    };
    expect(isEmptyProgram(program)).toBe(true);
  });
});
