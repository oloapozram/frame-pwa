import { describe, it, expect } from "vitest";
import {
  PhysiqueAnalysisSchema,
  GoalPhysiqueAnalysisSchema,
  RealisticAssessmentSchema,
  GeneratedProgramSchema,
} from "@/lib/ai/types";

// A structurally-complete current-physique analysis with every enum on-value.
const validPhysique = {
  currentBodyFatRange: [18, 22],
  frame: {
    shoulderWidth: "average",
    hipWidth: "average",
    clavicles: "average",
    limbProportions: "balanced",
    frameNote: "balanced frame",
  },
  muscleDevelopment: {
    chest: "moderate",
    back: "moderate",
    shoulders: "moderate",
    arms: "moderate",
    legs: "moderate",
    glutes: "moderate",
  },
  skin: {
    condition: "tight",
    stretchMarks: false,
    weightLossHistory: "none",
  },
  ethnicity: "unspecified",
  experienceEstimate: "intermediate",
};

const validGoal = {
  ...validPhysique,
  enhancementSignal: "natural",
  massLevel: "moderate",
  trainingHistoryRequired: "2-3 years consistent training",
};

describe("PhysiqueAnalysisSchema — value tolerance via .catch", () => {
  it("coerces an out-of-enum muscleDevelopment value to the default", () => {
    const result = PhysiqueAnalysisSchema.safeParse({
      ...validPhysique,
      muscleDevelopment: { ...validPhysique.muscleDevelopment, chest: "jacked" },
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.muscleDevelopment.chest).toBe("moderate");
  });

  it("coerces an out-of-enum frame width to the default", () => {
    const result = PhysiqueAnalysisSchema.safeParse({
      ...validPhysique,
      frame: { ...validPhysique.frame, shoulderWidth: "broad" },
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.frame.shoulderWidth).toBe("average");
  });

  it("coerces an out-of-enum skin condition / weightLossHistory to defaults", () => {
    const result = PhysiqueAnalysisSchema.safeParse({
      ...validPhysique,
      skin: { condition: "saggy", stretchMarks: true, weightLossHistory: "yes" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.skin.condition).toBe("tight");
      expect(result.data.skin.weightLossHistory).toBe("none");
    }
  });

  it("coerces an out-of-enum experienceEstimate to the default", () => {
    const result = PhysiqueAnalysisSchema.safeParse({
      ...validPhysique,
      experienceEstimate: "elite",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.experienceEstimate).toBe("intermediate");
  });

  it("falls back to a default body-fat tuple when the model omits/garbles it", () => {
    const result = PhysiqueAnalysisSchema.safeParse({
      ...validPhysique,
      currentBodyFatRange: "around 20%",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.currentBodyFatRange).toEqual([15, 25]);
  });

  // SHAPE errors must STILL fail.
  it("still rejects when a required object (frame) is missing", () => {
    const { frame, ...noFrame } = validPhysique;
    void frame;
    const result = PhysiqueAnalysisSchema.safeParse(noFrame);
    expect(result.success).toBe(false);
  });

  it("still rejects when a required field (frameNote) is missing", () => {
    const result = PhysiqueAnalysisSchema.safeParse({
      ...validPhysique,
      frame: {
        shoulderWidth: "average",
        hipWidth: "average",
        clavicles: "average",
        limbProportions: "balanced",
        // frameNote missing
      },
    });
    expect(result.success).toBe(false);
  });
});

describe("GoalPhysiqueAnalysisSchema — value tolerance via .catch", () => {
  it("parses a goal object with SEVERAL off-enum values to defaults", () => {
    const result = GoalPhysiqueAnalysisSchema.safeParse({
      ...validGoal,
      massLevel: "muscular", // off-enum — the e2e failure case
      enhancementSignal: "maybe",
      experienceEstimate: "pro",
      muscleDevelopment: { ...validGoal.muscleDevelopment, arms: "huge" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.massLevel).toBe("moderate");
      expect(result.data.enhancementSignal).toBe("unknown");
      expect(result.data.experienceEstimate).toBe("intermediate");
      expect(result.data.muscleDevelopment.arms).toBe("moderate");
    }
  });

  it("still rejects when a goal-only required field (trainingHistoryRequired) is missing", () => {
    const { trainingHistoryRequired, ...noHistory } = validGoal;
    void trainingHistoryRequired;
    const result = GoalPhysiqueAnalysisSchema.safeParse(noHistory);
    expect(result.success).toBe(false);
  });
});

describe("RealisticAssessmentSchema — numeric value tolerance via coerce + catch", () => {
  const validAssessment = {
    achievable: { weight: 80, bodyFat: 12, description: "lean and strong" },
    gap: { weightDelta: -5, fatDelta: -8, leanMassDelta: 3, estimatedMonths: 6 },
    recommendation: "cut then lean bulk",
    recalibrationPrompt: "consider extending the timeline",
  };

  it("parses a well-shaped assessment", () => {
    const result = RealisticAssessmentSchema.safeParse(validAssessment);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.gap.estimatedMonths).toBe(6);
  });

  // The active e2e blocker: model returns numbers AS STRINGS ("18") and the
  // bare z.number() rejected them → HTTP 400. coerce now parses them.
  it("coerces string-typed numbers (estimatedMonths '18', weight '82.5') to numbers", () => {
    const result = RealisticAssessmentSchema.safeParse({
      ...validAssessment,
      achievable: { weight: "82.5", bodyFat: "14", description: "lean" },
      gap: { weightDelta: "-5", fatDelta: "-8", leanMassDelta: "3", estimatedMonths: "18" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.achievable.weight).toBe(82.5);
      expect(result.data.achievable.bodyFat).toBe(14);
      expect(result.data.gap.estimatedMonths).toBe(18);
      // type stays `number` — consumers (GapCard arithmetic) stay safe
      expect(typeof result.data.gap.estimatedMonths).toBe("number");
    }
  });

  it("accepts decimal (non-integer) numbers", () => {
    const result = RealisticAssessmentSchema.safeParse({
      ...validAssessment,
      gap: { ...validAssessment.gap, estimatedMonths: 18.5 },
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.gap.estimatedMonths).toBe(18.5);
  });

  it("falls back to neutral defaults when a numeric field is total garbage", () => {
    const result = RealisticAssessmentSchema.safeParse({
      ...validAssessment,
      gap: { weightDelta: {}, fatDelta: null, leanMassDelta: [], estimatedMonths: "not a number" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.gap.estimatedMonths).toBe(12); // months default
      expect(result.data.gap.weightDelta).toBe(0); // delta default
      expect(result.data.gap.fatDelta).toBe(0);
      expect(result.data.gap.leanMassDelta).toBe(0);
    }
  });

  it("parses when an optional/defaultable field is missing (no flags, no recommendation)", () => {
    const { recommendation, recalibrationPrompt, ...partial } = validAssessment;
    void recommendation;
    void recalibrationPrompt;
    const result = RealisticAssessmentSchema.safeParse(partial); // no flags either
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.flags).toBeUndefined();
      expect(result.data.recommendation).toBe("");
      expect(result.data.recalibrationPrompt).toBe("");
    }
  });

  // SHAPE errors must STILL fail — a structurally-broken response fails honestly.
  it("still rejects when a required object (gap) is missing", () => {
    const { gap, ...noGap } = validAssessment;
    void gap;
    expect(RealisticAssessmentSchema.safeParse(noGap).success).toBe(false);
  });

  it("still rejects when a required object (achievable) is missing", () => {
    const { achievable, ...noAchievable } = validAssessment;
    void achievable;
    expect(RealisticAssessmentSchema.safeParse(noAchievable).success).toBe(false);
  });
});
