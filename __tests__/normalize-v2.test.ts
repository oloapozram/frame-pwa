import { describe, it, expect } from "vitest";
import { normalizeGeneratedPlanResponse } from "@/lib/ai/normalize";

describe("normalizeGeneratedPlanResponse — v2 wrapper shape", () => {
  it("normalizes day inside raw.program.schedule[] and raw.program.sessions[]", () => {
    const raw = {
      realisticAssessment: {},
      macros: {},
      periodization: {},
      program: {
        name: "Test",
        splitType: "4-day-UL",
        schedule: [
          { day: "Monday", sessionId: "s1" },
          { day: "Tues", sessionId: "s2" },
        ],
        sessions: [
          { id: "s1", name: "Upper", day: "MON", exercises: [] },
          { id: "s2", name: "Lower", day: "thursday", exercises: [] },
        ],
      },
    };
    const out = normalizeGeneratedPlanResponse(raw) as typeof raw;
    expect(out.program.schedule[0].day).toBe("mon");
    expect(out.program.schedule[1].day).toBe("tue");
    expect(out.program.sessions[0].day).toBe("mon");
    expect(out.program.sessions[1].day).toBe("thu");
  });

  it("still normalizes legacy no-wrapper shape (backward compat)", () => {
    const raw = {
      name: "Legacy",
      schedule: [{ day: "Monday", sessionId: "s1" }],
      sessions: [{ id: "s1", name: "Upper", day: "Tues", exercises: [] }],
    };
    const out = normalizeGeneratedPlanResponse(raw) as typeof raw;
    expect(out.schedule[0].day).toBe("mon");
    expect(out.sessions[0].day).toBe("tue");
  });

  it("treats wrapper as v2 only when program is an object (not a string)", () => {
    // A response with `program: "stringified-something"` is malformed —
    // schema will reject it. The normalizer should still pass it through
    // unchanged rather than crashing trying to recurse into a string.
    const raw = {
      program: "not-an-object",
      schedule: [{ day: "Monday", sessionId: "s1" }],
    };
    const out = normalizeGeneratedPlanResponse(raw) as typeof raw;
    // top-level fallback fired: schedule.day got normalized
    expect(out.schedule[0].day).toBe("mon");
  });

  it("leaves unknown days in raw.program.sessions[] in place (DB CHECK rejects)", () => {
    const raw = {
      program: {
        schedule: [{ day: "wednesday", sessionId: "s1" }],
        sessions: [{ id: "s1", name: "X", day: "wed", exercises: [] }],
      },
    };
    const out = normalizeGeneratedPlanResponse(raw) as typeof raw;
    expect(out.program.schedule[0].day).toBe("wednesday");
    expect(out.program.sessions[0].day).toBe("wed");
  });
});
