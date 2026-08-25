-- VFA Platform — 0015 · man of the match
--
-- VFA already awards this; the site simply had nowhere to record it. One
-- nullable column on `matches` rather than a table of awards, because it is
-- exactly one player per match and a table would only add a join to say so.
-- Seasons 01–07 keep it empty for the same reason they have no scorers: the
-- old database never recorded either, and inventing one would be a fabrication
-- that reads as a record.
--
-- Two rules, both in the database rather than only in the form above it:
--
--   1. The player must belong to one of the two clubs playing. A constraint
--      cannot say that — it spans tables — so a trigger does.
--   2. Only a played match has one. Un-playing a match clears it, the same way
--      the resolver clears a winner, so a reverted result cannot leave a man
--      of the match standing over a fixture that has not happened.

alter table matches
  add column if not exists motm_player_id uuid references players (id) on delete set null;

comment on column matches.motm_player_id is
  'Man of the match. Must play for one of the two clubs; cleared when the match is not played.';

-- ---------------------------------------------------------------------------
-- The two rules
-- ---------------------------------------------------------------------------
create or replace function public.enforce_motm()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  motm_team uuid;
begin
  -- A match that is not played has no man of the match, however it got here:
  -- a result being reverted is the case this exists for.
  if new.status is distinct from 'played' then
    new.motm_player_id := null;
    return new;
  end if;

  if new.motm_player_id is null then
    return new;
  end if;

  select team_id into motm_team from players where id = new.motm_player_id;

  /*
    `players.team_id` is the club the player is at now, and a transfer moves
    it. That is the right test at the moment of writing — you are picking from
    the two squads in front of you — and it is only ever applied on write, so
    a pick made today survives the player leaving tomorrow.
  */
  if motm_team is null
     or motm_team not in (new.home_team_id, new.away_team_id) then
    raise exception 'Man of the match must play for one of the two clubs';
  end if;

  return new;
end;
$$;

drop trigger if exists matches_motm_guard on matches;

-- After the resolver, which is what settles `status` for a two-legged tie.
create trigger matches_motm_guard
  before insert or update on matches
  for each row execute function public.enforce_motm();

-- ---------------------------------------------------------------------------
-- Who may set it
-- ---------------------------------------------------------------------------
-- Part of entering a result, not a capability of its own: whoever records the
-- score is who watched the match.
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
    return new;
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
    raise exception 'You do not have permission to assign Gameweeks';
  end if;

  return new;
end;
$$;
