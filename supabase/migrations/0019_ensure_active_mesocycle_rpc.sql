-- 0019: RPC ensure_active_mesocycle — idempotent MC1 creation.
--
-- Called by the generate-plan route (server-side, after exercises insert,
-- before onboarding_state step='complete') and by fetchActiveProgram recovery
-- (client-side, for legacy/pre-fix orphan healing).
--
-- Guarantees: a user can NEVER end up with a program but no active mesocycle.
-- Idempotency is enforced by:
--   1. Pre-insert existence SELECT — returns existing id if already active.
--   2. exception-when-unique_violation re-select — handles the concurrent-call race
--      (two simultaneous calls both pass the SELECT, one INSERT wins, the other
--      catches the partial-unique-index violation and re-selects the winner).
--
-- Models: start_next_mesocycle (0017) — same security-definer + auth.uid() shape.
-- Forward-only. No DROP. No data destruction.
-- DO NOT run supabase db push — orchestrator applies via Supabase MCP.

create or replace function ensure_active_mesocycle(p_program_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing_id uuid;
  v_new_id uuid;
begin
  if v_user_id is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;

  -- Verify the program belongs to the calling user before any write.
  -- Raises P0001 if not found (wrong user, non-existent, or RLS denial).
  if not exists (
    select 1 from programs where id = p_program_id and user_id = v_user_id
  ) then
    raise exception 'program not found or access denied' using errcode = 'P0001';
  end if;

  -- Fast path: active MC already exists — return its id (idempotent).
  select id into v_existing_id
  from mesocycles
  where user_id = v_user_id
    and program_id = p_program_id
    and status = 'active'
  limit 1;

  if v_existing_id is not null then
    return v_existing_id;
  end if;

  -- Insert MC1. Wrap in exception handler for the concurrent-call race:
  -- two callers both pass the SELECT above; one INSERT wins; the other
  -- hits the uq_meso_user_program_active partial unique index violation
  -- and falls into the exception block, re-selects, and returns the winner.
  begin
    insert into mesocycles (
      user_id, program_id, mc_number, start_date,
      length_weeks, current_week, status, rotations_completed
    )
    values (
      v_user_id, p_program_id, 1, current_date,
      8, 1, 'active', '[]'::jsonb
    )
    returning id into v_new_id;
  exception
    when unique_violation then
      -- Race: another concurrent call won the insert. Re-select and return.
      select id into v_new_id
      from mesocycles
      where user_id = v_user_id
        and program_id = p_program_id
        and status = 'active'
      limit 1;
  end;

  return v_new_id;
end;
$$;

revoke all on function ensure_active_mesocycle(uuid) from public;
grant execute on function ensure_active_mesocycle(uuid) to authenticated;
