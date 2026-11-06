-- VFA Platform — 0034 · regenerating a stage's fixtures is one guarded transaction
-- (audit DOM-1)
--
-- "Generate fixtures" used to delete every match and round of a stage through
-- the service-role client, which skips RLS and the closed-season lock, with no
-- check for results already entered. This function replaces that.
--
-- SECURITY INVOKER on purpose: the deletes and inserts run as the caller, so
-- RLS (fixtures.manage) and the season lock triggers apply. The standings
-- triggers those writes fire are SECURITY DEFINER themselves and keep working.
-- The whole body is one transaction, so any failure leaves the old fixtures
-- exactly as they were.
--
-- p_rounds: [{ number, group_id, pairings: [{home, away}], bye_team }]
-- Entries that share a `number` (one per group) share one rounds row.

create or replace function public.regenerate_stage_fixtures(p_stage_id uuid, p_rounds jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_competition_id uuid;
begin
  if not public.has_capability('fixtures.manage') then
    raise exception 'Not authorized to manage fixtures';
  end if;

  select competition_id into v_competition_id from stages where id = p_stage_id;
  if v_competition_id is null then
    raise exception 'Stage not found';
  end if;

  if exists (
    select 1 from matches
    where stage_id = p_stage_id and status in ('played', 'live')
  ) then
    raise exception 'This stage has played matches — fixtures cannot be regenerated. Edit individual fixtures instead.';
  end if;

  delete from matches where stage_id = p_stage_id;
  delete from rounds  where stage_id = p_stage_id;

  insert into rounds (stage_id, number, label)
  select p_stage_id, n, 'Round ' || n
  from (
    select distinct (r ->> 'number')::int as n
    from jsonb_array_elements(coalesce(p_rounds, '[]'::jsonb)) r
  ) numbers;

  -- Played pairings.
  insert into matches
    (competition_id, stage_id, group_id, round_id, home_team_id, away_team_id, status)
  select v_competition_id, p_stage_id, nullif(r ->> 'group_id', '')::uuid, rd.id,
         (p ->> 'home')::uuid, (p ->> 'away')::uuid, 'scheduled'
  from jsonb_array_elements(coalesce(p_rounds, '[]'::jsonb)) r
  cross join lateral jsonb_array_elements(coalesce(r -> 'pairings', '[]'::jsonb)) p
  join rounds rd on rd.stage_id = p_stage_id and rd.number = (r ->> 'number')::int;

  -- The club resting that round: a home team and no opponent.
  insert into matches
    (competition_id, stage_id, group_id, round_id, home_team_id, away_team_id, status)
  select v_competition_id, p_stage_id, nullif(r ->> 'group_id', '')::uuid, rd.id,
         (r ->> 'bye_team')::uuid, null, 'bye'
  from jsonb_array_elements(coalesce(p_rounds, '[]'::jsonb)) r
  join rounds rd on rd.stage_id = p_stage_id and rd.number = (r ->> 'number')::int
  where nullif(r ->> 'bye_team', '') is not null;
end;
$$;

-- Only signed-in users may call it (the capability check is inside).
revoke execute on function public.regenerate_stage_fixtures(uuid, jsonb) from public, anon;
grant execute on function public.regenerate_stage_fixtures(uuid, jsonb) to authenticated, service_role;

-- A resting club's BYE row is part of the fixture list, not a result. As the
-- guard stood, inserting one demanded results.enter, so a fixtures.manage
-- admin could not generate a stage with an odd number of clubs now that the
-- generator no longer runs as the service role. This is 0016's function
-- unchanged except for the one `status` test on INSERT.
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
    if (new.status not in ('scheduled', 'bye')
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
