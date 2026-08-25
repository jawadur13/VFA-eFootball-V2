-- VFA Platform — 0016 · put back what 0015 overwrote
--
-- 0015 added `motm_player_id` to the result columns by re-declaring
-- `enforce_match_column_capabilities` — and re-declared it from the version in
-- 0003, not the one actually in force. 0010 had since widened that trigger to
-- INSERT and DELETE and given the function a `tg_op` branch for each; the
-- replacement had neither, so every INSERT fell through to the UPDATE branch,
-- where `old` is null and `new.status is distinct from old.status` is
-- trivially true. The effect: an admin with `fixtures.manage` could no longer
-- create a fixture, because creating one was read as entering a result.
--
-- `npm run db:permission-matrix` caught it — "fixtures.manage can add a
-- fixture", the one case out of twenty-eight that turns on this exact branch.
--
-- This is 0010's function with one line added, which is all 0015 should have
-- been.

create or replace function public.enforce_match_column_capabilities()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  touches_fixture  boolean;
  touches_result   boolean;
  touches_gameweek boolean;
begin
  -- Trigger cascades (bracket advancement) legitimately change fixture columns
  -- on behalf of a results-only admin.
  if public.is_service_role() or public.is_internal_write() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not public.has_capability('fixtures.manage') then
      raise exception 'You do not have permission to create fixtures';
    end if;
    if new.gameweek_id is not null and not public.has_capability('gameweeks.manage') then
      raise exception 'You do not have permission to assign a Gameweek';
    end if;
    -- A fixture created with a result already on it — or with a man of the
    -- match — is a result being entered, whatever else it is.
    if (new.status <> 'scheduled'
        or new.home_score is not null
        or new.away_score is not null
        or new.motm_player_id is not null)
       and not public.has_capability('results.enter') then
      raise exception 'You do not have permission to enter results';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if not public.has_capability('fixtures.manage') then
      raise exception 'You do not have permission to delete fixtures';
    end if;
    return old;
  end if;

  touches_fixture :=
       new.home_team_id  is distinct from old.home_team_id
    or new.away_team_id  is distinct from old.away_team_id
    or new.stage_id      is distinct from old.stage_id
    or new.group_id      is distinct from old.group_id
    or new.round_id      is distinct from old.round_id
    or new.bracket_slot  is distinct from old.bracket_slot
    or new.next_match_id is distinct from old.next_match_id
    or new.next_slot     is distinct from old.next_slot
    or new.is_two_legged is distinct from old.is_two_legged;

  touches_result :=
       new.status         is distinct from old.status
    or new.home_score     is distinct from old.home_score
    or new.away_score     is distinct from old.away_score
    or new.extra_time     is distinct from old.extra_time
    or new.penalties      is distinct from old.penalties
    or new.home_pens      is distinct from old.home_pens
    or new.away_pens      is distinct from old.away_pens
    or new.motm_player_id is distinct from old.motm_player_id;

  touches_gameweek := new.gameweek_id is distinct from old.gameweek_id;

  if touches_fixture and not public.has_capability('fixtures.manage') then
    raise exception 'You do not have permission to change fixtures';
  end if;
  if touches_result and not public.has_capability('results.enter') then
    raise exception 'You do not have permission to enter results';
  end if;
  if touches_gameweek and not public.has_capability('gameweeks.manage') then
    raise exception 'You do not have permission to move matches between Gameweeks';
  end if;

  return new;
end;
$$;
