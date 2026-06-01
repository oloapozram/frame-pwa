-- 0013_mesocycles.sql — Phase 3 periodization schema
-- Forward-only. No DROP. No data destruction.
-- Forward-only migration; apply in order.

-- ── mesocycles ─────────────────────────────────────────────────────────────────
-- One active row per (user_id, program_id). Historical rows coexist (status != 'active').

create table if not exists mesocycles (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references auth.users(id) on delete cascade,
  program_id       uuid        not null references programs(id) on delete cascade,
  mc_number        int         not null,                    -- 1, 2, 3…
  start_date       date        not null default current_date,
  length_weeks     int         not null default 8,
  current_week     int         not null default 1 check (current_week between 1 and 9),
  status           text        not null default 'active'
                               check (status in ('active', 'completed', 'paused')),
  pending_program_id uuid      null references programs(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- At most one active mesocycle per (user_id, program_id)
create unique index if not exists uq_meso_user_program_active
  on mesocycles(user_id, program_id)
  where status = 'active';

create index if not exists idx_meso_user on mesocycles(user_id, start_date desc);

-- ── progression_rules ──────────────────────────────────────────────────────────
-- Per (mesocycle_id, exercise_id) progression state.

create table if not exists progression_rules (
  id                     uuid        primary key default gen_random_uuid(),
  mesocycle_id           uuid        not null references mesocycles(id) on delete cascade,
  exercise_id            text        not null references program_exercises(id) on delete cascade,
  current_baseline_weight numeric(6,2) not null default 0,
  current_baseline_reps  int         not null default 0,
  last_assessed_at       timestamptz not null default now()
);

create unique index if not exists uq_progrule_meso_exercise
  on progression_rules(mesocycle_id, exercise_id);

-- ── set_logs extensions ────────────────────────────────────────────────────────
-- All new columns nullable — preserves backward-compat with Phase 1 rows.

alter table set_logs
  add column if not exists mesocycle_id     uuid        null references mesocycles(id) on delete set null,
  add column if not exists prescribed_weight numeric(6,2) null,
  add column if not exists prescribed_reps  int         null,
  add column if not exists prescribed_rir   text        null;

create index if not exists idx_setlogs_meso on set_logs(user_id, mesocycle_id);

-- ── RLS ────────────────────────────────────────────────────────────────────────
-- Mirror pattern from 0004_rls.sql.

alter table mesocycles enable row level security;
alter table progression_rules enable row level security;

create policy "own mesocycles" on mesocycles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- progression_rules is keyed by mesocycle_id; route ownership through mesocycles.
create policy "own progression_rules" on progression_rules
  for all using (
    exists (
      select 1 from mesocycles m
      where m.id = progression_rules.mesocycle_id
        and m.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from mesocycles m
      where m.id = progression_rules.mesocycle_id
        and m.user_id = auth.uid()
    )
  );

-- ── Backfill: MC1 for existing active programs (Q-A) ─────────────────────────
-- For each existing programs row with active=true, insert MC1 at week 1 starting today.
-- Preserves idempotency: the unique index uq_meso_user_program_active prevents duplicates
-- if this migration is somehow re-applied.

insert into mesocycles (user_id, program_id, mc_number, start_date, length_weeks, current_week, status)
select
  p.user_id,
  p.id,
  1,
  current_date,
  8,
  1,
  'active'
from programs p
where p.active = true
  and not exists (
    select 1 from mesocycles m
    where m.user_id = p.user_id
      and m.program_id = p.id
      and m.status = 'active'
  );
