-- 0017: RPC to atomically transition mc1 → mc2 for the same program.
--
-- Reuses the existing program (no AI regen) because set_logs.exercise_id
-- cascade-references program_exercises.id (0002_logs.sql:3) — regenerating
-- the program would destroy historical set_logs lineage.
--
-- The partial unique index uq_meso_user_program_active (0013:24-26)
-- enforces ≤1 active mesocycle per user+program; the RPC must flip the
-- prior 'active' row to 'completed' BEFORE inserting the new one in the
-- same transaction.

create or replace function start_next_mesocycle()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_prev_id uuid;
  v_program_id uuid;
  v_mc_number int;
  v_length_weeks int;
  v_new_id uuid;
begin
  if v_user_id is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;

  -- Find the currently active mesocycle for this user.
  select id, program_id, mc_number, length_weeks
    into v_prev_id, v_program_id, v_mc_number, v_length_weeks
  from mesocycles
  where user_id = v_user_id and status = 'active'
  order by created_at desc
  limit 1;

  if v_prev_id is null then
    raise exception 'no active mesocycle' using errcode = 'P0001';
  end if;

  -- Atomic flip+insert: mc1 → 'completed' first, then mc2 inserted.
  -- Partial unique index requires this order.
  update mesocycles
     set status = 'completed',
         completed_at = now(),
         updated_at = now()
   where id = v_prev_id;

  insert into mesocycles (
    user_id, program_id, mc_number, start_date,
    length_weeks, current_week, status, rotations_completed
  )
  values (
    v_user_id, v_program_id, v_mc_number + 1, current_date,
    v_length_weeks, 1, 'active', '[]'::jsonb
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

revoke all on function start_next_mesocycle() from public;
grant execute on function start_next_mesocycle() to authenticated;
