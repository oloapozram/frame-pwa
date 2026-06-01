-- 0018_program_exercise_progression.sql — Per-exercise per-phase progression JSONB
-- Forward-only. No DROP. No backfill. Idempotent (add column if not exists).
-- DO NOT run supabase db push — orchestrator applies via Supabase MCP after review.
--
-- Adds a single nullable JSONB column on program_exercises to hold AI-emitted
-- per-phase progression targets. Null means "use static fallback" (existing rows
-- remain valid with no backfill — backward-compatible by design).
--
-- Shape (keyed by phase name matching lib/phases.ts Phase union):
-- {
--   "re-test":      { "sets": 4, "repsTarget": "6-10", "rir": "2" },
--   "accumulation": { "sets": 4, "repsTarget": "6-10", "rir": "2" },
--   "build":        { "sets": 4, "repsTarget": "6-10", "rir": "1" },
--   "peak":         { "sets": 4, "repsTarget": "6-10", "rir": "0-1" },
--   "deload":       { "sets": 4, "repsTarget": "8-12", "rir": "4" }  -- optional entry
-- }
-- When null (legacy programs): ExerciseCard falls back to static sets/repsTarget/rir.
-- RLS is table-level "for all" (0004_rls.sql lines 12-16) — no policy change needed.

alter table program_exercises
  add column if not exists progression jsonb null;

comment on column program_exercises.progression is
  'AI-emitted per-phase progression targets. Shape: Record<"re-test"|"accumulation"|"build"|"peak"|"deload", {sets:number,repsTarget:string,rir:string}>. Null = use static sets/repsTarget/rir fallback (all pre-0018 rows).';
