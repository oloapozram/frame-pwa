create table if not exists physique_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  photo_id uuid references photo_entries(id) on delete set null,
  type text not null check (type in ('current','goal')),
  analysis jsonb not null,
  model_used text not null,
  cost_estimate numeric(8,4),
  created_at timestamptz not null default now()
);
create index if not exists idx_physique_user on physique_analyses(user_id, created_at desc);

alter table physique_analyses enable row level security;
create policy "own physique" on physique_analyses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists realistic_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  current_analysis_id uuid references physique_analyses(id) on delete set null,
  goal_analysis_id uuid references physique_analyses(id) on delete set null,
  achievable jsonb not null,    -- { weight, bodyFat, description }
  gap jsonb not null,           -- { weightDelta, fatDelta, leanMassDelta, estimatedMonths }
  flags jsonb,                  -- { frame?, skin?, timeline?, coherence? }
  recommendation text not null,
  recalibration_prompt text,
  accepted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_assess_user on realistic_assessments(user_id, created_at desc);

alter table realistic_assessments enable row level security;
create policy "own assessments" on realistic_assessments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
