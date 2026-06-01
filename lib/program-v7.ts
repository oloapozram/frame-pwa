// Default 4-day Upper/Lower program data (a sensible example split).
// This is the seed program a new user gets; edit it to match your own program.

/** Phase keys matching lib/phases.ts Phase union. */
type Phase = "re-test" | "accumulation" | "build" | "peak" | "deload";

/** Per-phase display targets for an exercise. */
export type ExercisePhaseTargets = {
  sets: number;
  repsTarget: string;
  rir: string;
};

export type ProgramExercise = {
  id: string;
  day: "mon" | "tue" | "thu" | "fri";
  order: number;
  name: string;
  sets: number;
  repsTarget: string;
  rir: string;
  muscleGroup: string;
  notes?: string;
  /**
   * Optional structured per-phase progression. When present, ExerciseCard reads
   * the current mesocycle week → phase and renders the matching entry.
   * When absent (legacy / static programs), falls back to static sets/repsTarget/rir.
   * Shape: Record<Phase, ExercisePhaseTargets> (partial — not all phases required).
   */
  progression?: Partial<Record<Phase, ExercisePhaseTargets>>;
};

export type ProgramSession = {
  id: string;
  name: string;
  day: "mon" | "tue" | "thu" | "fri";
  exercises: Omit<ProgramExercise, "id" | "day">[];
};

export type ProgramV7Shape = {
  name: string;
  version: number;
  splitType: "4-day-UL";
  schedule: { day: "mon" | "tue" | "thu" | "fri"; sessionId: string }[];
  sessions: ProgramSession[];
};

// ── Nested structure (source of truth) ────────────────────────────────────────

export const programV7: ProgramV7Shape = {
  name: "4-Day Upper/Lower",
  version: 7,
  splitType: "4-day-UL",
  schedule: [
    { day: "mon", sessionId: "mon-upper-press" },
    { day: "tue", sessionId: "tue-lower-quad" },
    { day: "thu", sessionId: "thu-upper-pull" },
    { day: "fri", sessionId: "fri-lower-posterior" },
  ],
  sessions: [
    {
      id: "mon-upper-press",
      name: "Upper · Press lean",
      day: "mon",
      exercises: [
        { order: 1, name: "Unilateral Smith Bench · 15°", sets: 4, repsTarget: "6-10/side", rir: "0-1", muscleGroup: "chest", notes: "Work to weaker side rep count first" },
        { order: 2, name: "Wide-Grip Lat Pulldown", sets: 4, repsTarget: "6-10", rir: "0-1", muscleGroup: "back", notes: "Width emphasis" },
        { order: 3, name: "Incline Chest Press Machine", sets: 3, repsTarget: "8-10", rir: "0-1", muscleGroup: "chest" },
        { order: 4, name: "Chest-Supported Row", sets: 3, repsTarget: "8-12", rir: "0", muscleGroup: "back" },
        { order: 5, name: "Cable Lateral Raise", sets: 3, repsTarget: "12-20", rir: "0-1", muscleGroup: "shoulders-side" },
        { order: 6, name: "Face Pull", sets: 3, repsTarget: "15-20", rir: "0", muscleGroup: "shoulders-rear" },
        { order: 7, name: "Incline DB Curl", sets: 3, repsTarget: "8-12", rir: "0", muscleGroup: "biceps" },
        { order: 8, name: "Cable Triceps Pushdown", sets: 3, repsTarget: "10-15", rir: "0", muscleGroup: "triceps" },
      ],
    },
    {
      id: "tue-lower-quad",
      name: "Lower · Quad",
      day: "tue",
      exercises: [
        { order: 1, name: "Pendulum Squat", sets: 5, repsTarget: "4-6", rir: "1-2", muscleGroup: "quads", notes: "Heavy compound · arc-based · deep ROM" },
        { order: 2, name: "Leg Press", sets: 4, repsTarget: "8-12", rir: "0-1", muscleGroup: "quads" },
        { order: 3, name: "Cable RDL", sets: 3, repsTarget: "6-8", rir: "1-2", muscleGroup: "hamstrings", notes: "Straight bar, low pulley · hip hinge" },
        { order: 4, name: "Leg Extension", sets: 3, repsTarget: "12-15", rir: "0", muscleGroup: "quads" },
        { order: 5, name: "Standing Calf Raise", sets: 4, repsTarget: "6-10", rir: "0", muscleGroup: "calves" },
      ],
    },
    {
      id: "thu-upper-pull",
      name: "Upper · Pull lean",
      day: "thu",
      exercises: [
        { order: 1, name: "Incline Machine · 30°", sets: 4, repsTarget: "8-12", rir: "0-1", muscleGroup: "chest" },
        { order: 2, name: "T-bar / Chest-Supported Row", sets: 4, repsTarget: "8-12", rir: "0-1", muscleGroup: "back" },
        { order: 3, name: "Cable Pullover", sets: 3, repsTarget: "10-15", rir: "0", muscleGroup: "back", notes: "Lat width isolation" },
        { order: 4, name: "Rope Hammer Curl", sets: 3, repsTarget: "10-12", rir: "0", muscleGroup: "biceps", notes: "Brachialis emphasis" },
        { order: 5, name: "Cable Lateral Raise", sets: 3, repsTarget: "15-20", rir: "0-1", muscleGroup: "shoulders-side" },
        { order: 6, name: "Dip Machine · forward lean", sets: 3, repsTarget: "8-12", rir: "0-1", muscleGroup: "chest", notes: "Chest emphasis, not triceps" },
        { order: 7, name: "Rear Delt Fly", sets: 3, repsTarget: "12-15", rir: "0", muscleGroup: "shoulders-rear" },
        { order: 8, name: "EZ Skullcrusher", sets: 3, repsTarget: "10-12", rir: "0", muscleGroup: "triceps" },
        { order: 9, name: "Preacher / EZ Curl", sets: 3, repsTarget: "8-12", rir: "0", muscleGroup: "biceps" },
      ],
    },
    {
      id: "fri-lower-posterior",
      name: "Lower · Posterior",
      day: "fri",
      exercises: [
        { order: 1, name: "Trap Deadlift Machine", sets: 4, repsTarget: "6-8", rir: "1", muscleGroup: "posterior-chain", notes: "Heavy compound · neutral grip" },
        { order: 2, name: "Hack Squat", sets: 3, repsTarget: "8-12", rir: "0-1", muscleGroup: "quads" },
        { order: 3, name: "Standing Hip Thrust Machine", sets: 4, repsTarget: "6-10", rir: "0-1", muscleGroup: "glutes" },
        { order: 4, name: "Donkey Kick Machine", sets: 3, repsTarget: "10-15/side", rir: "0", muscleGroup: "glutes" },
        { order: 5, name: "Lying / Seated Leg Curl", sets: 4, repsTarget: "10-12", rir: "0", muscleGroup: "hamstrings" },
        { order: 6, name: "Seated Calf Raise", sets: 4, repsTarget: "12-15", rir: "0", muscleGroup: "calves" },
        { order: 7, name: "Hanging Leg Raise", sets: 3, repsTarget: "10-15", rir: "—", muscleGroup: "core" },
      ],
    },
  ],
};

// ── Flat array derived from sessions (backward-compatible for Training tab) ───

function deriveId(day: string, order: number, name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
  return `${day}-${order}-${slug}`;
}

export const PROGRAM_V7: ProgramExercise[] = programV7.sessions.flatMap(
  (session) =>
    session.exercises.map((ex) => ({
      id: deriveId(session.day, ex.order, ex.name),
      day: session.day,
      order: ex.order,
      name: ex.name,
      sets: ex.sets,
      repsTarget: ex.repsTarget,
      rir: ex.rir,
      muscleGroup: ex.muscleGroup,
      ...(ex.notes ? { notes: ex.notes } : {}),
    }))
);

// ── Helpers ───────────────────────────────────────────────────────────────────

export function exercisesForDay(day: "mon" | "tue" | "thu" | "fri") {
  return PROGRAM_V7.filter((e) => e.day === day).sort(
    (a, b) => a.order - b.order
  );
}

export function todayDayKey(): "mon" | "tue" | "thu" | "fri" | null {
  const d = new Date().getDay(); // 0=Sun
  if (d === 1) return "mon";
  if (d === 2) return "tue";
  if (d === 4) return "thu";
  if (d === 5) return "fri";
  return null; // rest day
}
