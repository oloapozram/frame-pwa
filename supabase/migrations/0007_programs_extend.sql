alter table programs
  add column if not exists split_type text,
  add column if not exists schedule jsonb,
  add column if not exists source text default 'manual' check (source in ('manual','ai','seed'));

-- 'demo' rows for users without a real plan are NEVER inserted; resolution happens at app read time.
