create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  route text not null,  -- 'analyze-photo' | 'assess' | 'generate-plan'
  input_tokens int,
  output_tokens int,
  cost_estimate numeric(8,4),
  model_used text,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_usage_user_day on ai_usage(user_id, route, created_at);

alter table ai_usage enable row level security;
-- users can SELECT their own usage (cost monitoring page)
create policy "own ai_usage read" on ai_usage for select using (user_id = auth.uid());
-- API routes insert via the user's session — server uses authenticated user's JWT
create policy "own ai_usage insert" on ai_usage for insert with check (user_id = auth.uid());
