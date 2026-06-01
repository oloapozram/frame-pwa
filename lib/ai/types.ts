import { z } from "zod";

// ── User input types ──────────────────────────────────────────────────────────

export interface UserBasicInfo {
  name: string;
  sex: "male" | "female" | "other";
  heightCm: number;
  currentWeightKg: number;
  age: number;
  experience: "beginner" | "intermediate" | "advanced";
}

export interface UserGoals {
  primary:
    | "lean-recomp"
    | "mass"
    | "fat-loss"
    | "athletic"
    | "strength"
    | "general-health";
  targetWeightKg?: number;
  timelineMonths?: number;
  vision: string;
}

export interface UserConstraints {
  injuries: string[];
  movementRestrictions: string[];
  sportCommitments: { name: string; daysPerWeek: number; days?: string[] }[];
  weightHistory?: { significant: boolean; details?: string };
  medications?: string;
  equipmentCategory: "full-gym" | "home-gym" | "limited";
  equipmentDetails?: string;
}

// ── Zod schemas for AI response validation ────────────────────────────────────

// Tolerance policy: response SHAPE stays strict (required objects/fields must
// exist), but value-level enums/tuples NEVER hard-fail on AI phrasing variance.
// `.catch(default)` returns the neutral default when the model emits an
// out-of-enum value AND preserves the enum-union TS type, so consumers need no
// changes. Shape errors (missing object/field, wrong type) still throw → 400.
export const PhysiqueAnalysisSchema = z.object({
  currentBodyFatRange: z.tuple([z.number(), z.number()]).catch([15, 25]),
  frame: z.object({
    shoulderWidth: z.enum(["narrow", "average", "wide"]).catch("average"),
    hipWidth: z.enum(["narrow", "average", "wide"]).catch("average"),
    clavicles: z.enum(["short", "average", "long"]).catch("average"),
    limbProportions: z.enum(["short", "balanced", "long"]).catch("balanced"),
    frameNote: z.string(),
  }),
  muscleDevelopment: z.object({
    chest: z.enum(["underdeveloped", "moderate", "developed"]).catch("moderate"),
    back: z.enum(["underdeveloped", "moderate", "developed"]).catch("moderate"),
    shoulders: z.enum(["underdeveloped", "moderate", "developed"]).catch("moderate"),
    arms: z.enum(["underdeveloped", "moderate", "developed"]).catch("moderate"),
    legs: z.enum(["underdeveloped", "moderate", "developed"]).catch("moderate"),
    glutes: z.enum(["underdeveloped", "moderate", "developed"]).catch("moderate"),
  }),
  skin: z.object({
    condition: z
      .enum(["tight", "mild laxity", "moderate laxity", "significant laxity"])
      .catch("tight"),
    stretchMarks: z.boolean(),
    weightLossHistory: z.enum(["none", "possible", "likely"]).catch("none"),
  }),
  ethnicity: z.string(),
  experienceEstimate: z
    .enum(["beginner", "intermediate", "advanced"])
    .catch("intermediate"),
});

export type PhysiqueAnalysisData = z.infer<typeof PhysiqueAnalysisSchema>;

// Goal photo includes enhancementSignal
export const GoalPhysiqueAnalysisSchema = PhysiqueAnalysisSchema.extend({
  enhancementSignal: z
    .enum(["natural", "enhanced-light", "clearly-enhanced", "unknown"])
    .catch("unknown"),
  massLevel: z
    .enum(["lean", "moderate", "developed", "very-developed"])
    .catch("moderate"),
  trainingHistoryRequired: z.string(),
});

export type GoalPhysiqueAnalysisData = z.infer<
  typeof GoalPhysiqueAnalysisSchema
>;

// RealisticAssessment is the LAST onboarding gate before plan generation — it
// must never hard-fail on AI value variance. Every numeric leaf is
// `z.coerce.number()` (string "18" → 18) with a neutral `.catch(default)` so
// total garbage degrades to a sane value instead of a 400; the type stays
// `number`, so consumers (AssessmentReview, GapCard arithmetic) need no guards.
// String fields the model might phrase-vary or omit get `.catch("")` /
// `.optional()`. Object SHAPE stays required (the `achievable`/`gap` objects
// must exist) so a structurally-broken response still fails honestly — only
// their leaf values are tolerant.
export const RealisticAssessmentSchema = z.object({
  achievable: z.object({
    weight: z.coerce.number().catch(0),
    bodyFat: z.coerce.number().catch(15),
    description: z.string().catch(""),
  }),
  gap: z.object({
    weightDelta: z.coerce.number().catch(0),
    fatDelta: z.coerce.number().catch(0),
    leanMassDelta: z.coerce.number().catch(0),
    estimatedMonths: z.coerce.number().catch(12),
  }),
  flags: z
    .object({
      frame: z.string().optional(),
      skin: z.string().optional(),
      timeline: z.string().optional(),
      coherence: z.string().optional(),
    })
    .optional()
    .catch(undefined),
  recommendation: z.string().catch(""),
  recalibrationPrompt: z.string().catch(""),
});

export type RealisticAssessmentData = z.infer<typeof RealisticAssessmentSchema>;

// Generated program exercise.
// CONSERVATIVE tolerance: the program drives the entire training UI + DB rows,
// so STRUCTURE stays strict — `name`/`muscleGroup` identifiers must be present
// and well-typed, no defaulting structure away. We ONLY tolerate trivial
// numeric formatting on leaf values the model legitimately varies: `order`/`sets`
// as `z.coerce.number()` (handles "4" → 4) and `repsTarget`/`rir` as
// `z.coerce.string()` (handles a model emitting `rir: 1` → "1"); consumers render
// both as display strings. No `.catch` here — a number that can't coerce (object,
// null) still fails, so a malformed program is rejected, not silently defaulted.
//
// EXCEPTION: `progression` is OPTIONAL and uses `.catch(undefined)`. Rationale:
// it is purely additive (new programs get week-shifting behavior; old programs fall
// back to static sets/repsTarget/rir). A malformed progression must degrade to
// "ignore" rather than reject the whole plan — this is the ONE justified use of
// .catch on the conservative program tier, because the failure mode must be
// graceful degradation, never a 400 on plan generation.
const ExercisePhaseTargetsSchema = z.object({
  sets: z.coerce.number(),
  repsTarget: z.coerce.string(),
  rir: z.coerce.string(),
});

// Progression shape: each phase key is optional (partial record — model may emit only
// the phases that vary). Uses z.object (not z.record) so Zod strips unknown keys and
// each present phase entry is independently optional. Phase keys match lib/phases.ts
// Phase union: "re-test" | "accumulation" | "build" | "peak" | "deload".
const ExerciseProgressionSchema = z.object({
  "re-test":      ExercisePhaseTargetsSchema.optional(),
  "accumulation": ExercisePhaseTargetsSchema.optional(),
  "build":        ExercisePhaseTargetsSchema.optional(),
  "peak":         ExercisePhaseTargetsSchema.optional(),
  "deload":       ExercisePhaseTargetsSchema.optional(),
});

export const GeneratedExerciseSchema = z.object({
  order: z.coerce.number(),
  name: z.string(),
  sets: z.coerce.number(),
  repsTarget: z.coerce.string(),
  rir: z.coerce.string(),
  muscleGroup: z.string(),
  notes: z.string().optional(),
  // NEW: optional per-phase progression. Phase keys must match lib/phases.ts Phase union.
  // Partial record allowed (model may emit only phases that vary).
  // .catch(undefined): a structurally-broken progression degrades to undefined (static fallback)
  // instead of rejecting the whole plan.
  progression: ExerciseProgressionSchema
    .optional()
    .catch(undefined),
});

// `day` is OPTIONAL on the session — the v2 prompt's strict JSON spec omits
// it (the model expresses day-binding through `schedule[].sessionId → id`),
// while the legacy prompt and stored programs still carry it. Route code
// derives the canonical day per session by joining schedule first, then
// falling back to session.day when present.
export const GeneratedSessionSchema = z.object({
  id: z.string(),
  name: z.string(),
  day: z.string().optional(),
  exercises: z.array(GeneratedExerciseSchema),
});

// Legacy AI periodization shape (P3D / T26). Retained as a permissive
// fallback for any program persisted before 0016 that the wrapper v2 schema
// hasn't migrated yet. New plans emit PeriodizationV2 (below).
export const PeriodizationSchema = z.object({
  mesocycleLength: z.union([z.literal(8), z.literal(12)]),
});

export type PeriodizationData = z.infer<typeof PeriodizationSchema>;

// v2 periodization shape — extended block emitted by generate-plan v2.
// STRUCTURE stays strict (architect spec) so phases/rotation/deload are
// schema-validated rather than `.catch`'d into shapelessness. Only the
// inner numeric leaves coerce (model may emit "8" / "0.5"). Phase shape:
// { weeks: [number], phase: string, compoundRIR: number, isolationRIR: number }
export const PeriodizationV2Schema = z.object({
  mesocycleWeeks: z.coerce.number(),
  phases: z.array(
    z.object({
      weeks: z.array(z.coerce.number()),
      phase: z.string(),
      compoundRIR: z.coerce.number(),
      isolationRIR: z.coerce.number(),
    })
  ),
  rotationSchedule: z.array(
    z.object({
      week: z.coerce.number(),
      swapDay: z.string(),
    })
  ),
  deloadProtocol: z.object({
    loadMultiplier: z.coerce.number(),
    setMultiplier: z.coerce.number(),
    RIR: z.coerce.number(),
  }),
});

export type PeriodizationV2Data = z.infer<typeof PeriodizationV2Schema>;

// Inner program object. Same semantic role as the previous top-level program
// schema — renamed conceptually (now nested under GeneratedPlanResponse) but
// the export name stays `GeneratedProgramSchema` so all UI consumers
// (PlanPreview, useGeneratedPlan, plan/page) keep working without a rename.
export const GeneratedProgramSchema = z.object({
  name: z.string(),
  splitType: z.string(),
  schedule: z.array(
    z.object({
      day: z.string(),
      sessionId: z.string(),
    })
  ),
  sessions: z.array(GeneratedSessionSchema),
  // periodization on the inner program stays optional + LEGACY shape for
  // backward-compat with stored programs/.parse calls in tests; v2 emits
  // periodization at the top level of GeneratedPlanResponse instead.
  periodization: PeriodizationSchema.optional(),
});

export type GeneratedProgramData = z.infer<typeof GeneratedProgramSchema>;

// Macros block — Tier-1 tolerance (`.catch` on every numeric leaf). Same
// rationale as RealisticAssessment: macros render to a card the user sees
// post-generation, structural failures on a sub-field shouldn't 400 the
// whole plan-gen response. Anchors stays a permissive array (model
// emits `{ name, macros: { calories, protein, carbs, fat } }` per the
// prompt but downstream just renders a name + key/value list).
const MacroDayTargetsSchema = z.object({
  calories: z.coerce.number().catch(0),
  protein: z.coerce.number().catch(0),
  carbs: z.coerce.number().catch(0),
  fat: z.coerce.number().catch(0),
});

export const MacrosSchema = z.object({
  trainingDay: MacroDayTargetsSchema.catch({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  }),
  restDay: MacroDayTargetsSchema.catch({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  }),
  anchors: z
    .array(
      z.object({
        name: z.string().catch(""),
        macros: z.record(z.string(), z.unknown()).catch({}),
      })
    )
    .catch([]),
});

export type MacrosData = z.infer<typeof MacrosSchema>;

// Top-level v2 wrapper — what the model emits for /api/ai/generate-plan and
// what the route persists into `programs`, `program_exercises`,
// `realistic_assessments(source='generate-plan')`, and `program_macros`.
export const GeneratedPlanResponseSchema = z.object({
  realisticAssessment: RealisticAssessmentSchema,
  program: GeneratedProgramSchema,
  macros: MacrosSchema,
  periodization: PeriodizationV2Schema,
});

export type GeneratedPlanResponseData = z.infer<
  typeof GeneratedPlanResponseSchema
>;

/**
 * @deprecated Use `GeneratedProgramSchema` directly. Alias retained for one
 * release cycle so any external import that grabbed the previous-name export
 * doesn't break on upgrade. Remove in the next cleanup PR.
 */
export const _LegacyGeneratedProgramSchema = GeneratedProgramSchema;
