import { describe, it, expect } from "vitest";
import {
  normalizeDay,
  normalizeGeneratedPlanResponse,
} from "@/lib/ai/normalize";

describe("normalizeDay", () => {
  it("passes canonical 3-char codes through unchanged", () => {
    expect(normalizeDay("mon")).toBe("mon");
    expect(normalizeDay("tue")).toBe("tue");
    expect(normalizeDay("thu")).toBe("thu");
    expect(normalizeDay("fri")).toBe("fri");
  });

  it("lowercases uppercase 3-char codes", () => {
    expect(normalizeDay("MON")).toBe("mon");
    expect(normalizeDay("Fri")).toBe("fri");
  });

  it("collapses full day names to 3-char codes", () => {
    expect(normalizeDay("Monday")).toBe("mon");
    expect(normalizeDay("monday")).toBe("mon");
    expect(normalizeDay("Tuesday")).toBe("tue");
    expect(normalizeDay("Thursday")).toBe("thu");
    expect(normalizeDay("friday")).toBe("fri");
  });

  it("handles common abbreviated variants", () => {
    expect(normalizeDay("Tues")).toBe("tue");
    expect(normalizeDay("Thur")).toBe("thu");
    expect(normalizeDay("Thurs")).toBe("thu");
  });

  it("strips session prefixes (matches day suffix)", () => {
    expect(normalizeDay("upper-a-mon")).toBe("mon");
    expect(normalizeDay("lower-b-friday")).toBe("fri");
    expect(normalizeDay("push-tue")).toBe("tue");
  });

  it("passes unknown days through UNCHANGED so DB CHECK can reject", () => {
    // wed/sat/sun are valid English day phrases but NOT in the DB CHECK set
    // ('mon','tue','thu','fri'). We deliberately DO NOT collapse them to a
    // valid day — that would silently substitute structure. Per
    // feedback_ai_schema_tolerance_policy.md: pass through, let the insert
    // fail the CHECK constraint, let the route hard-fail atomically.
    expect(normalizeDay("wed")).toBe("wed");
    expect(normalizeDay("Wednesday")).toBe("Wednesday");
    expect(normalizeDay("sat")).toBe("sat");
    expect(normalizeDay("Sunday")).toBe("Sunday");
  });

  it("passes total garbage through unchanged", () => {
    expect(normalizeDay("")).toBe("");
    expect(normalizeDay("xyz")).toBe("xyz");
    expect(normalizeDay("123")).toBe("123");
  });

  it("stringifies non-string inputs (still schema-rejectable)", () => {
    expect(normalizeDay(null)).toBe("null");
    expect(normalizeDay(undefined)).toBe("undefined");
    expect(normalizeDay(42)).toBe("42");
  });
});

describe("normalizeGeneratedPlanResponse", () => {
  it("normalizes day in program.schedule[] and program.sessions[]", () => {
    const raw = {
      name: "Test Program",
      splitType: "4-day-UL",
      schedule: [
        { day: "Monday", sessionId: "s1" },
        { day: "Tues", sessionId: "s2" },
      ],
      sessions: [
        { id: "s1", name: "Upper", day: "MON", exercises: [] },
        { id: "s2", name: "Lower", day: "thursday", exercises: [] },
      ],
    };
    const out = normalizeGeneratedPlanResponse(raw) as typeof raw;
    expect(out.schedule[0].day).toBe("mon");
    expect(out.schedule[1].day).toBe("tue");
    expect(out.sessions[0].day).toBe("mon");
    expect(out.sessions[1].day).toBe("thu");
  });

  it("returns input unchanged when schedule/sessions are missing", () => {
    expect(normalizeGeneratedPlanResponse({})).toEqual({});
    expect(normalizeGeneratedPlanResponse({ name: "x" })).toEqual({ name: "x" });
  });

  it("returns non-object inputs unchanged", () => {
    expect(normalizeGeneratedPlanResponse(null)).toBeNull();
    expect(normalizeGeneratedPlanResponse(undefined)).toBeUndefined();
    expect(normalizeGeneratedPlanResponse("nope")).toBe("nope");
  });

  it("leaves unknown days in place so the route can hard-fail downstream", () => {
    const raw = {
      schedule: [{ day: "wednesday", sessionId: "s1" }],
      sessions: [{ id: "s1", name: "X", day: "wed", exercises: [] }],
    };
    const out = normalizeGeneratedPlanResponse(raw) as typeof raw;
    // wednesday/wed don't map to canonical codes — they pass through. The
    // insert then fails the CHECK constraint and the route's atomic rollback
    // path triggers. Critical: we do NOT default to "mon" here.
    expect(out.schedule[0].day).toBe("wednesday");
    expect(out.sessions[0].day).toBe("wed");
  });
});
