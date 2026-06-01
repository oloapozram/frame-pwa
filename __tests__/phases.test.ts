import { describe, it, expect } from "vitest";
import { PHASE_RULES, getPhaseForWeek, shouldAdvanceWeek, getDeloadProtocol } from "@/lib/phases";

describe("PHASE_RULES", () => {
  it("week 1 is accumulation Re-test, compoundRir=2, isolationRir=1", () => {
    const rule = PHASE_RULES[1];
    expect(rule.phase).toBe("re-test");
    expect(rule.compoundRir).toBe(2);
    expect(rule.isolationRir).toBe(1);
  });

  it("week 5 is build, compoundRir=1, isolationRir=0", () => {
    const rule = PHASE_RULES[5];
    expect(rule.phase).toBe("build");
    expect(rule.compoundRir).toBe(1);
    expect(rule.isolationRir).toBe(0);
  });

  it("week 8 is peak, compoundRir=0, isolationRir=0", () => {
    const rule = PHASE_RULES[8];
    expect(rule.phase).toBe("peak");
    expect(rule.compoundRir).toBe(0);
    expect(rule.isolationRir).toBe(0);
  });

  it("week 9 is deload, compoundRir=4, isolationRir=4", () => {
    const rule = PHASE_RULES[9];
    expect(rule.phase).toBe("deload");
    expect(rule.compoundRir).toBe(4);
    expect(rule.isolationRir).toBe(4);
  });

  it("has entries for all 9 weeks", () => {
    for (let w = 1; w <= 9; w++) {
      expect(PHASE_RULES[w as keyof typeof PHASE_RULES]).toBeDefined();
    }
  });
});

describe("getPhaseForWeek", () => {
  it("returns correct row for week 1", () => {
    const row = getPhaseForWeek(1);
    expect(row.phase).toBe("re-test");
  });

  it("returns correct row for week 3 (build)", () => {
    const row = getPhaseForWeek(3);
    expect(row.phase).toBe("build");
    expect(row.compoundRir).toBe(1);
  });

  it("returns correct row for week 9 (deload)", () => {
    const row = getPhaseForWeek(9);
    expect(row.phase).toBe("deload");
  });
});

describe("shouldAdvanceWeek", () => {
  // A minimal mesocycle shape for testing
  function makeMeso(weekStartedAt: Date) {
    return { weekStartedAt };
  }

  it("returns false mid-week (Wednesday)", () => {
    // weekStartedAt = this Monday, today = Wednesday (same week)
    const monday = new Date(2026, 4, 25); // 2026-05-25 Monday
    const wednesday = new Date(2026, 4, 27); // 2026-05-27 Wednesday
    expect(shouldAdvanceWeek(makeMeso(monday), wednesday)).toBe(false);
  });

  it("returns true on Sunday when week started Monday (6 days elapsed)", () => {
    // weekStartedAt = last Monday; today = this Sunday
    const monday = new Date(2026, 4, 25); // 2026-05-25 Monday
    const sunday = new Date(2026, 4, 31); // 2026-05-31 Sunday = 6 days elapsed → advance
    expect(shouldAdvanceWeek(makeMeso(monday), sunday)).toBe(true);
  });

  it("returns false when weekStartedAt is today (just started)", () => {
    const today = new Date(2026, 4, 25);
    expect(shouldAdvanceWeek(makeMeso(today), today)).toBe(false);
  });

  it("returns false on Saturday (not Sunday rollover)", () => {
    const monday = new Date(2026, 4, 25);
    const saturday = new Date(2026, 4, 30); // Saturday
    expect(shouldAdvanceWeek(makeMeso(monday), saturday)).toBe(false);
  });
});

describe("getDeloadProtocol", () => {
  it("returns correct multipliers", () => {
    const protocol = getDeloadProtocol();
    expect(protocol.loadMultiplier).toBe(0.5);
    expect(protocol.setMultiplier).toBe(0.5);
    expect(protocol.rirOverride).toBe(4);
  });
});
