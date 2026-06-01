create table if not exists onboarding_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  step text not null default 'basic' check (step in ('basic','goals','constraints','photos','review','plan','complete')),
  basic_info jsonb,
  goals jsonb,
  constraints jsonb,
  photos jsonb,        -- { currentPhotoId, goalPhotoId }
  assessment_id uuid,  -- FK to realistic_assessments.id, set after AI runs
  program_id uuid,     -- FK to programs.id, set after plan gen
  disclaimer_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table onboarding_state enable row level security;
create policy "own onboarding" on onboarding_state
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
