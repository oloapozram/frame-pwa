create table if not exists set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text not null references program_exercises(id) on delete cascade,
  date date not null,
  set_number int not null,
  weight numeric(6,2) not null,
  reps int not null,
  rir int,
  done boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_setlogs_user_date on set_logs(user_id, date);
create index if not exists idx_setlogs_exercise on set_logs(user_id, exercise_id, date);

create table if not exists protein_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  item text not null,
  grams numeric(6,2) not null,
  protein numeric(6,2) not null, -- denormalized so deletes don't break totals
  time time,
  created_at timestamptz not null default now()
);
create index if not exists idx_protein_user_date on protein_entries(user_id, date);

create table if not exists weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  weight numeric(5,2) not null,
  body_fat numeric(4,1),
  created_at timestamptz not null default now()
);
create unique index if not exists uq_weight_user_date on weight_entries(user_id, date);

create table if not exists user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  protein_target int not null default 200,
  weight_goal numeric(5,2) not null default 85,
  weight_unit text not null default 'kg' check (weight_unit in ('kg','lb')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
