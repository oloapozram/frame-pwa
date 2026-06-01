import { describe, it, expect } from "vitest";
import {
  GeneratedPlanResponseSchema,
  MacrosSchema,
  PeriodizationV2Schema,
  RealisticAssessmentSchema,
} from "@/lib/ai/types";

// A canned v2 response — 4 top-level keys, mirrors what the new prompt's
// strict JSON output spec emits.
const validV2Response = {
  realisticAssessment: {
    achievable: { weight: 82, bodyFat: 12, description: "Lean recomp peak." },
    gap: {
      weightDelta: -3,
      fatDelta: -8,
      leanMassDelta: 5,
      estimatedMonths: 9,
    },
    flags: { timeline: "Aggressive timeline; expect 12mo realistically." },
    recommendation: "Hold protein at 2.2 g/kg, lean recomp.",
    recalibrationPrompt: "",
  },
  program: {
    name: "Upper / Lower Hypertrophy v8",
    splitType: "4-day-UL",
    schedule: [
      { day: "mon", sessionId: "ua" },
      { day: "tue", sessionId: "la" },
      { day: "thu", sessionId: "ub" },
      { day: "fri", sessionId: "lb" },
    ],
    sessions: [
      {
        id: "ua",
        name: "Upper A",
        exercises: [
          {
            order: 1,
            name: "Bench",
            sets: 4,
            repsTarget: "6-10",
            rir: "1",
            muscleGroup: "chest",
          },
        ],
      },
      {
        id: "la",
        name: "Lower A",
        exercises: [
          {
            order: 1,
            name: "Squat",
            sets: 4,
            repsTarget: "5-8",
            rir: "1",
            muscleGroup: "quads",
          },
        ],
      },
      {
        id: "ub",
        name: "Upper B",
        exercises: [
          {
            order: 1,
            name: "Row",
            sets: 4,
            repsTarget: "6-10",
            rir: "1",
            muscleGroup: "back",
          },
        ],
      },
      {
        id: "lb",
        name: "Lower B",
        exercises: [
          {
            order: 1,
            name: "RDL",
            sets: 3,
            repsTarget: "8-12",
            rir: "1",
            muscleGroup: "hamstrings",
          },
        ],
      },
    ],
  },
  macros: {
    trainingDay: { calories: 2900, protein: 180, carbs: 350, fat: 80 },
    restDay: { calories: 2400, protein: 180, carbs: 220, fat: 80 },
    anchors: [
      {
        name: "Pre-workout",
        macros: { calories: 350, protein: 30, carbs: 60 },
      },
    ],
  },
  periodization: {
    mesocycleWeeks: 8,
    phases: [
      { weeks: [1, 2], phase: "Accumulation", compoundRIR: 2, isolationRIR: 1 },
      { weeks: [3, 4, 5], phase: "Build", compoundRIR: 1, isolationRIR: 1 },
      { weeks: [6, 7, 8], phase: "Peak", compoundRIR: 0, isolationRIR: 0 },
    ],
    rotationSchedule: [
      { week: 2, swapDay: "thu" },
      { week: 3, swapDay: "fri" },
      { week: 4, swapDay: "mon" },
      { week: 5, swapDay: "tue" },
    ],
    deloadProtocol: { loadMultiplier: 0.5, setMultiplier: 0.5, RIR: 4 },
  },
};

describe("GeneratedPlanResponseSchema — happy path", () => {
  it("parses a canned full v2 response (all 4 keys present)", () => {
    const result = GeneratedPlanResponseSchema.safeParse(validV2Response);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.realisticAssessment.achievable.weight).toBe(82);
      expect(result.data.program.name).toBe("Upper / Lower Hypertrophy v8");
      expect(result.data.macros.trainingDay.protein).toBe(180);
      expect(result.data.periodization.mesocycleWeeks).toBe(8);
      expect(result.data.periodization.phases).toHaveLength(3);
    }
  });
});

describe("Tier-1 tolerance (RealisticAssessment + Macros)", () => {
  it("restores defaults when macros.trainingDay is malformed (.catch)", () => {
    const malformed = {
      ...validV2Response,
      macros: {
        ...validV2Response.macros,
        trainingDay: "this is not an object" as unknown,
      },
    };
    const result = GeneratedPlanResponseSchema.safeParse(malformed);
    expect(result.success).toBe(true);
    if (result.success) {
      // .catch restored the zeroed default — rest of the macros block survives.
      expect(result.data.macros.trainingDay).toEqual({
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
      });
      expect(result.data.macros.restDay.calories).toBe(2400);
    }
  });

  it("RealisticAssessmentSchema coerces string numerics on every leaf", () => {
    const result = RealisticAssessmentSchema.safeParse({
      achievable: { weight: "82", bodyFat: "12", description: "ok" },
      gap: {
        weightDelta: "-3",
        fatDelta: "-8",
        leanMassDelta: "5",
        estimatedMonths: "9",
      },
      recommendation: "go",
      recalibrationPrompt: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.achievable.weight).toBe(82);
      expect(result.data.gap.estimatedMonths).toBe(9);
    }
  });

  it("MacrosSchema .catch on anchors falls back to []", () => {
    const result = MacrosSchema.safeParse({
      trainingDay: { calories: 2900, protein: 180, carbs: 350, fat: 80 },
      restDay: { calories: 2400, protein: 180, carbs: 220, fat: 80 },
      anchors: "not-an-array" as unknown,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.anchors).toEqual([]);
    }
  });
});

describe("Tier-2 strict (program subtree)", () => {
  it("rejects when program.sessions[].name is missing (structural identifier)", () => {
    const malformed = {
      ...validV2Response,
      program: {
        ...validV2Response.program,
        sessions: validV2Response.program.sessions.map((s, i) =>
          i === 0 ? { id: s.id, exercises: s.exercises } : s
        ),
      },
    };
    const result = GeneratedPlanResponseSchema.safeParse(malformed);
    expect(result.success).toBe(false);
  });

  it("rejects when program.name is wrong type (no .catch on structure)", () => {
    const malformed = {
      ...validV2Response,
      program: { ...validV2Response.program, name: 123 as unknown },
    };
    const result = GeneratedPlanResponseSchema.safeParse(malformed);
    expect(result.success).toBe(false);
  });
});

describe("Periodization v2", () => {
  it("parses the canonical 8-week / 3-phase shape", () => {
    const result = PeriodizationV2Schema.safeParse(validV2Response.periodization);
    expect(result.success).toBe(true);
  });

  it("coerces string numerics inside phases", () => {
    const result = PeriodizationV2Schema.safeParse({
      mesocycleWeeks: "8",
      phases: [
        {
          weeks: ["1", "2"],
          phase: "Accumulation",
          compoundRIR: "2",
          isolationRIR: "1",
        },
      ],
      rotationSchedule: [{ week: "2", swapDay: "thu" }],
      deloadProtocol: { loadMultiplier: "0.5", setMultiplier: "0.5", RIR: "4" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.mesocycleWeeks).toBe(8);
      expect(result.data.phases[0].weeks).toEqual([1, 2]);
    }
  });

  it("rejects when the deloadProtocol object is missing (structure strict)", () => {
    const result = PeriodizationV2Schema.safeParse({
      mesocycleWeeks: 8,
      phases: [],
      rotationSchedule: [],
    });
    expect(result.success).toBe(false);
  });
});
