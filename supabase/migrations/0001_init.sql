-- programs (versioned per user)
create table if not exists programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  version int not null default 7,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists program_exercises (
  id text primary key, -- e.g., 'mon-smith-15'
  program_id uuid not null references programs(id) on delete cascade,
  day text not null check (day in ('mon','tue','thu','fri')),
  "order" int not null,
  name text not null,
  sets int not null,
  reps_target text not null,
  rir text not null,
  muscle_group text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_pex_program_day on program_exercises(program_id, day, "order");
