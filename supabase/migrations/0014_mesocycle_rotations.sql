-- 0014_mesocycle_rotations.sql — Phase 3C adaptive-prompts schema
-- Forward-only. No DROP. No data destruction.
-- Forward-only migration; apply in order.
--
-- Adds the two columns P3C needs on mesocycles:
--   completed_at        — set when a mesocycle is finished (was previously
--                         inferred from status='completed'; now explicit so the
--                         MesocycleCompleteScreen can gate on completed_at IS NULL).
--   rotations_completed — JSONB log of scheduled rotations already prompted+applied,
--                         so RotationPrompt never re-prompts the same week.
--
-- Shape of each rotations_completed element:
--   { "week": <int>, "exerciseId": "<program_exercises.id>", "newExerciseId": "<alt id>" }

alter table mesocycles
  add column if not exists completed_at        timestamptz null,
  add column if not exists rotations_completed jsonb       not null default '[]'::jsonb;
