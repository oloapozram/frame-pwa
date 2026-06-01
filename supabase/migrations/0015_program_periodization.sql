-- 0015_program_periodization.sql — Phase 3D AI-periodization schema (ships dormant)
-- Forward-only. No DROP. No data destruction. Idempotent.
-- Forward-only migration; apply in order.
--
-- Adds a single nullable JSONB column on programs to hold AI-emitted
-- periodization. Per the locked P3D decision the AI emits ONLY:
--   { "mesocycleLength": 8 | 12 }
-- Strength/athletic/fat-loss phase shapes are deferred — do not model them here.
-- Nullable so all existing program rows remain valid with no backfill.

alter table programs
  add column if not exists periodization jsonb null;

comment on column programs.periodization is
  'AI-emitted periodization (P3D). Shape: { "mesocycleLength": 8 | 12 }. Dormant until the CYCLE flow consumes it.';
