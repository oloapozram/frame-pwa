import { describe, it, expect } from "vitest";
import { computeSuggestedLoad, detectAutoRegulation } from "@/lib/progression";
import { PHASE_RULES } from "@/lib/phases";

// Helpers
function makeSetLog(weight: number, reps: number, rir: number, setNumber = 1) {
  return { weight, reps, rir, setNumber, done: true };
}

describe("computeSuggestedLoad", () => {
  const buildPhase = PHASE_RULES[3]; // compoundRir=1, isolationRir=1

  it("+2.5kg when last session hit top of rep range × all sets at target RIR", () => {
    // Rep range "6-10" top = 10; last session did 8 reps at RIR 1 (target = 1) => top of clean range
    // Spec: top of range = performed reps hit or exceed target reps at target RIR
    const lastSetLog = makeSetLog(30, 8, 2); // 30kg, 8 reps, RIR 2
    const baseline = { currentBaselineWeight: 30, currentBaselineReps: 8 };
    // Phase is week 2 (accumulation), target RIR = 2 (compound). Last hit target => +2.5
    const accumPhase = PHASE_RULES[2];
    const result = computeSuggestedLoad(lastSetLog, baseline, accumPhase);
    expect(result.suggestedWeight).toBe(32.5);
    expect(result.reason).toMatch(/progression/i);
  });

  it("holds weight when last session did not reach top of range at target RIR", () => {
    // Did 6 reps (mid-range of 6-10) at RIR 2 — NOT at target clean finish
    const lastSetLog = makeSetLog(30, 6, 3); // more reps left = not at target
    const baseline = { currentBaselineWeight: 30, currentBaselineReps: 6 };
    const accumPhase = PHASE_RULES[2]; // compoundRir = 2
    const result = computeSuggestedLoad(lastSetLog, baseline, accumPhase);
    expect(result.suggestedWeight).toBe(30); // no jump
    expect(result.reason).toMatch(/hold|maintain/i);
  });

  it("week-1 empty state returns baseline weight with re-test reason", () => {
    // No last set log (null) — week 1 empty state
    const baseline = { currentBaselineWeight: 0, currentBaselineReps: 0 };
    const result = computeSuggestedLoad(null, baseline, PHASE_RULES[1]);
    expect(result.suggestedWeight).toBe(0);
    expect(result.reason).toMatch(/first session|re-test|no data/i);
  });

  it("deload week halves the suggested weight", () => {
    const lastSetLog = makeSetLog(80, 6, 1);
    const baseline = { currentBaselineWeight: 80, currentBaselineReps: 6 };
    const deloadPhase = PHASE_RULES[9]; // deload
    const result = computeSuggestedLoad(lastSetLog, baseline, deloadPhase);
    expect(result.suggestedWeight).toBe(40); // 80 * 0.5
    expect(result.reason).toMatch(/deload/i);
  });

  it("returns suggestedReps equal to baseline reps", () => {
    const lastSetLog = makeSetLog(30, 8, 2);
    const baseline = { currentBaselineWeight: 30, currentBaselineReps: 8 };
    const result = computeSuggestedLoad(lastSetLog, baseline, PHASE_RULES[2]);
    expect(result.suggestedReps).toBe(8);
  });
});

describe("detectAutoRegulation", () => {
  it("fires when actual load < 80% of prescribed (set #1)", () => {
    const firstSetLog = makeSetLog(23, 8, 2, 1); // 23kg actual
    const prescribedLoad = 30; // 23 < 30*0.8=24 → fires
    const result = detectAutoRegulation(firstSetLog, prescribedLoad);
    expect(result.shouldFire).toBe(true);
    expect(result.suggestedDrop).toBeDefined();
    expect(result.suggestedDrop!).toBeCloseTo(30 * 0.875, 1); // -12.5%
  });

  it("does not fire when actual load >= 80% of prescribed", () => {
    const firstSetLog = makeSetLog(27, 8, 2, 1); // 27kg actual
    const prescribedLoad = 30; // 27 >= 30*0.8=24 → no fire
    const result = detectAutoRegulation(firstSetLog, prescribedLoad);
    expect(result.shouldFire).toBe(false);
    expect(result.suggestedDrop).toBeUndefined();
  });

  it("does not fire when set number > 1", () => {
    // Auto-reg fires after set #1 only (Q-B locked decision)
    const setLog = makeSetLog(20, 8, 2, 2); // set 2, very low weight
    const prescribedLoad = 30;
    const result = detectAutoRegulation(setLog, prescribedLoad);
    expect(result.shouldFire).toBe(false);
  });

  it("does not fire when no prescribed load (null/zero)", () => {
    const firstSetLog = makeSetLog(20, 8, 2, 1);
    const result = detectAutoRegulation(firstSetLog, 0);
    expect(result.shouldFire).toBe(false);
  });

  it("fires at exactly the boundary (just below 80%)", () => {
    // 24 = 30 * 0.8 exactly — spec says "< 80%", so 24 should NOT fire
    const firstSetLog = makeSetLog(24, 8, 2, 1);
    const prescribedLoad = 30;
    const result = detectAutoRegulation(firstSetLog, prescribedLoad);
    expect(result.shouldFire).toBe(false);
  });

  it("fires when actual is well below 80%", () => {
    const firstSetLog = makeSetLog(20, 8, 2, 1); // 20 < 30*0.8=24
    const prescribedLoad = 30;
    const result = detectAutoRegulation(firstSetLog, prescribedLoad);
    expect(result.shouldFire).toBe(true);
  });
});
