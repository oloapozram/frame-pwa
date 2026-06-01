-- 0016: extend realistic_assessments for plan-gen-time emission + add program_macros
--
-- Generate-plan v2 emits realisticAssessment + macros alongside the program.
-- We REUSE realistic_assessments (added at assess-time in 0009) for the
-- plan-gen-time row too, distinguished by `source`. New rows from
-- generate-plan get `source='generate-plan'` and a `program_id` link;
-- existing assess-time rows backfill to `source='assess'` via the default.
--
-- program_macros is a 1:1 child of programs for the macros block.
--
-- Periodization JSONB upgrade is a safety-net UPDATE — no rows expected
-- today (test programs cleaned up) but ship it so future test data with
-- the old `{mesocycleLength}` shape converts on apply.

alter table realistic_assessments
  add column source text not null default 'assess',
  add column program_id uuid null references programs(id) on delete set null;

create index if not exists idx_realistic_assessments_program_id
  on realistic_assessments(program_id);

create table program_macros (
  program_id uuid primary key references programs(id) on delete cascade,
  training_calories int not null,
  training_protein int not null,
  training_carbs int not null,
  training_fat int not null,
  rest_calories int not null,
  rest_protein int not null,
  rest_carbs int not null,
  rest_fat int not null,
  anchors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table program_macros enable row level security;

-- `for all using/with check` per `feedback_rls_insert_policy_required.md`:
-- route writes use the session anon-key client (not service-role), so a
-- SELECT-only policy would let the route read macros but fail every INSERT,
-- triggering the atomic rollback and leaving the user unable to onboard.
create policy "Users can manage own program_macros" on program_macros
  for all
  using (
    program_id in (select id from programs where user_id = auth.uid())
  )
  with check (
    program_id in (select id from programs where user_id = auth.uid())
  );

-- One-shot upgrade of any existing periodization rows from old
-- {mesocycleLength:int} to new {mesocycleWeeks, phases, rotationSchedule,
-- deloadProtocol} shape. 0 rows expected today; safety net for future.
update programs
set periodization = jsonb_build_object(
  'mesocycleWeeks', coalesce((periodization->>'mesocycleLength')::int, 8),
  'phases', '[]'::jsonb,
  'rotationSchedule', '[]'::jsonb,
  'deloadProtocol', jsonb_build_object(
    'loadMultiplier', 0.5,
    'setMultiplier', 0.5,
    'RIR', 4
  )
)
where periodization ? 'mesocycleLength'
  and not (periodization ? 'mesocycleWeeks');
