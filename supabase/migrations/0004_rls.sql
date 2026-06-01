alter table programs enable row level security;
alter table program_exercises enable row level security;
alter table set_logs enable row level security;
alter table protein_entries enable row level security;
alter table weight_entries enable row level security;
alter table photo_entries enable row level security;
alter table user_settings enable row level security;

create policy "own programs" on programs
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own program_exercises" on program_exercises
  for all using (
    exists (select 1 from programs p where p.id = program_exercises.program_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from programs p where p.id = program_exercises.program_id and p.user_id = auth.uid())
  );

create policy "own set_logs" on set_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own protein" on protein_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own weight" on weight_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own photos" on photo_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own settings" on user_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
