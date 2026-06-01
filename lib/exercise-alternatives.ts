/**
 * Static alternatives pool keyed by muscleGroup.
 * v1: hardcoded. Future: swap for AI-generated alternatives based on equipment access.
 *
 * Each entry is a minimal ProgramExercise-compatible shape.
 * `id` uses prefix "alt-" to distinguish from program exercise IDs.
 */

export interface AlternativeExercise {
  id: string;
  name: string;
  muscleGroup: string;
  sets: number;
  repsTarget: string;
  rir: string;
}

const pool: Record<string, AlternativeExercise[]> = {
  chest: [
    { id: "alt-chest-1", name: "Flat Barbell Bench Press", muscleGroup: "chest", sets: 4, repsTarget: "6-10", rir: "0-1" },
    { id: "alt-chest-2", name: "Flat DB Bench Press", muscleGroup: "chest", sets: 3, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-chest-3", name: "Incline DB Press", muscleGroup: "chest", sets: 3, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-chest-4", name: "Cable Chest Fly", muscleGroup: "chest", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-chest-5", name: "Pec Deck Machine", muscleGroup: "chest", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-chest-6", name: "Push-Up (weighted)", muscleGroup: "chest", sets: 4, repsTarget: "10-15", rir: "0-1" },
    { id: "alt-chest-7", name: "Smith Machine Bench Press", muscleGroup: "chest", sets: 3, repsTarget: "8-12", rir: "0-1" },
  ],
  back: [
    { id: "alt-back-1", name: "Barbell Row", muscleGroup: "back", sets: 4, repsTarget: "6-10", rir: "0-1" },
    { id: "alt-back-2", name: "DB Row", muscleGroup: "back", sets: 3, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-back-3", name: "Seated Cable Row", muscleGroup: "back", sets: 3, repsTarget: "10-12", rir: "0" },
    { id: "alt-back-4", name: "Underhand Lat Pulldown", muscleGroup: "back", sets: 3, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-back-5", name: "Pull-Up", muscleGroup: "back", sets: 4, repsTarget: "6-10", rir: "0-1" },
    { id: "alt-back-6", name: "Chest-Supported Machine Row", muscleGroup: "back", sets: 3, repsTarget: "10-12", rir: "0" },
    { id: "alt-back-7", name: "Straight-Arm Pulldown", muscleGroup: "back", sets: 3, repsTarget: "12-15", rir: "0" },
  ],
  "shoulders-side": [
    { id: "alt-side-1", name: "DB Lateral Raise", muscleGroup: "shoulders-side", sets: 4, repsTarget: "12-20", rir: "0-1" },
    { id: "alt-side-2", name: "Machine Lateral Raise", muscleGroup: "shoulders-side", sets: 3, repsTarget: "12-20", rir: "0" },
    { id: "alt-side-3", name: "Leaning Cable Lateral Raise", muscleGroup: "shoulders-side", sets: 3, repsTarget: "15-20", rir: "0" },
    { id: "alt-side-4", name: "Upright Row", muscleGroup: "shoulders-side", sets: 3, repsTarget: "10-15", rir: "0-1" },
    { id: "alt-side-5", name: "Plate Lateral Raise", muscleGroup: "shoulders-side", sets: 3, repsTarget: "12-20", rir: "0" },
  ],
  "shoulders-rear": [
    { id: "alt-rear-1", name: "Reverse Pec Deck", muscleGroup: "shoulders-rear", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-rear-2", name: "DB Rear Delt Fly", muscleGroup: "shoulders-rear", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-rear-3", name: "Band Pull-Apart", muscleGroup: "shoulders-rear", sets: 3, repsTarget: "15-20", rir: "0" },
    { id: "alt-rear-4", name: "Cable Rear Delt Fly", muscleGroup: "shoulders-rear", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-rear-5", name: "Prone DB Rear Delt Raise", muscleGroup: "shoulders-rear", sets: 3, repsTarget: "12-15", rir: "0" },
  ],
  biceps: [
    { id: "alt-bi-1", name: "Barbell Curl", muscleGroup: "biceps", sets: 3, repsTarget: "8-12", rir: "0" },
    { id: "alt-bi-2", name: "DB Hammer Curl", muscleGroup: "biceps", sets: 3, repsTarget: "10-12", rir: "0" },
    { id: "alt-bi-3", name: "Cable Curl", muscleGroup: "biceps", sets: 3, repsTarget: "10-15", rir: "0" },
    { id: "alt-bi-4", name: "Concentration Curl", muscleGroup: "biceps", sets: 3, repsTarget: "10-12", rir: "0" },
    { id: "alt-bi-5", name: "Machine Curl", muscleGroup: "biceps", sets: 3, repsTarget: "10-12", rir: "0" },
    { id: "alt-bi-6", name: "Spider Curl", muscleGroup: "biceps", sets: 3, repsTarget: "10-12", rir: "0" },
  ],
  triceps: [
    { id: "alt-tri-1", name: "Overhead Cable Triceps Extension", muscleGroup: "triceps", sets: 3, repsTarget: "10-15", rir: "0" },
    { id: "alt-tri-2", name: "Close-Grip Bench Press", muscleGroup: "triceps", sets: 3, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-tri-3", name: "DB Overhead Extension", muscleGroup: "triceps", sets: 3, repsTarget: "10-15", rir: "0" },
    { id: "alt-tri-4", name: "Rope Pushdown", muscleGroup: "triceps", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-tri-5", name: "Dip (triceps-focused)", muscleGroup: "triceps", sets: 3, repsTarget: "8-12", rir: "0-1" },
  ],
  quads: [
    { id: "alt-quad-1", name: "Front Squat", muscleGroup: "quads", sets: 4, repsTarget: "6-10", rir: "1-2" },
    { id: "alt-quad-2", name: "Bulgarian Split Squat", muscleGroup: "quads", sets: 3, repsTarget: "8-12/side", rir: "0-1" },
    { id: "alt-quad-3", name: "Smith Machine Squat", muscleGroup: "quads", sets: 4, repsTarget: "6-10", rir: "1-2" },
    { id: "alt-quad-4", name: "Walking Lunge", muscleGroup: "quads", sets: 3, repsTarget: "10-12/side", rir: "0-1" },
    { id: "alt-quad-5", name: "Step-Up", muscleGroup: "quads", sets: 3, repsTarget: "10-12/side", rir: "0-1" },
    { id: "alt-quad-6", name: "Sissy Squat", muscleGroup: "quads", sets: 3, repsTarget: "10-15", rir: "0" },
  ],
  hamstrings: [
    { id: "alt-ham-1", name: "Romanian Deadlift", muscleGroup: "hamstrings", sets: 4, repsTarget: "8-12", rir: "1-2" },
    { id: "alt-ham-2", name: "Good Morning", muscleGroup: "hamstrings", sets: 3, repsTarget: "10-12", rir: "1-2" },
    { id: "alt-ham-3", name: "Nordic Curl", muscleGroup: "hamstrings", sets: 3, repsTarget: "6-10", rir: "0-1" },
    { id: "alt-ham-4", name: "Single-Leg Leg Curl", muscleGroup: "hamstrings", sets: 3, repsTarget: "10-12/side", rir: "0" },
    { id: "alt-ham-5", name: "Seated Leg Curl Machine", muscleGroup: "hamstrings", sets: 4, repsTarget: "10-12", rir: "0" },
  ],
  glutes: [
    { id: "alt-glute-1", name: "Barbell Hip Thrust", muscleGroup: "glutes", sets: 4, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-glute-2", name: "Cable Kickback", muscleGroup: "glutes", sets: 3, repsTarget: "12-15/side", rir: "0" },
    { id: "alt-glute-3", name: "Single-Leg Hip Thrust", muscleGroup: "glutes", sets: 3, repsTarget: "10-12/side", rir: "0-1" },
    { id: "alt-glute-4", name: "Sumo Deadlift", muscleGroup: "glutes", sets: 4, repsTarget: "6-8", rir: "1" },
    { id: "alt-glute-5", name: "Reverse Hyperextension", muscleGroup: "glutes", sets: 3, repsTarget: "10-15", rir: "0" },
  ],
  calves: [
    { id: "alt-calf-1", name: "Donkey Calf Raise", muscleGroup: "calves", sets: 4, repsTarget: "8-12", rir: "0" },
    { id: "alt-calf-2", name: "Leg Press Calf Raise", muscleGroup: "calves", sets: 4, repsTarget: "12-15", rir: "0" },
    { id: "alt-calf-3", name: "Single-Leg Standing Calf Raise", muscleGroup: "calves", sets: 4, repsTarget: "8-12/side", rir: "0" },
    { id: "alt-calf-4", name: "Smith Machine Calf Raise", muscleGroup: "calves", sets: 4, repsTarget: "10-15", rir: "0" },
    { id: "alt-calf-5", name: "Seated Calf Press", muscleGroup: "calves", sets: 4, repsTarget: "12-15", rir: "0" },
  ],
  core: [
    { id: "alt-core-1", name: "Cable Crunch", muscleGroup: "core", sets: 3, repsTarget: "12-15", rir: "0" },
    { id: "alt-core-2", name: "Ab Wheel Rollout", muscleGroup: "core", sets: 3, repsTarget: "8-12", rir: "0-1" },
    { id: "alt-core-3", name: "Decline Sit-Up", muscleGroup: "core", sets: 3, repsTarget: "10-15", rir: "0" },
    { id: "alt-core-4", name: "Dragon Flag (assisted)", muscleGroup: "core", sets: 3, repsTarget: "6-10", rir: "0-1" },
    { id: "alt-core-5", name: "Toes-to-Bar", muscleGroup: "core", sets: 3, repsTarget: "8-12", rir: "0-1" },
  ],
  "posterior-chain": [
    { id: "alt-pc-1", name: "Conventional Deadlift", muscleGroup: "posterior-chain", sets: 4, repsTarget: "4-6", rir: "1-2" },
    { id: "alt-pc-2", name: "Rack Pull", muscleGroup: "posterior-chain", sets: 4, repsTarget: "4-8", rir: "1" },
    { id: "alt-pc-3", name: "Romanian Deadlift (heavy)", muscleGroup: "posterior-chain", sets: 4, repsTarget: "6-8", rir: "1" },
    { id: "alt-pc-4", name: "Good Morning (heavy)", muscleGroup: "posterior-chain", sets: 3, repsTarget: "6-10", rir: "1-2" },
    { id: "alt-pc-5", name: "Hex Bar Deadlift", muscleGroup: "posterior-chain", sets: 4, repsTarget: "4-6", rir: "1" },
  ],
};

export function getAlternatives(muscleGroup: string): AlternativeExercise[] {
  return (pool[muscleGroup] ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
}

export default pool;
