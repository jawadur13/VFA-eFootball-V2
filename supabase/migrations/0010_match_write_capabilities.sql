-- VFA Platform — 0010 · guard match INSERT and DELETE, not only UPDATE
--
-- `matches` is written by three capabilities and RLS is row-level, so which
-- columns each may touch is enforced by a trigger. That trigger was `before
-- update` only, which left a hole the permission matrix found: an admin with
-- `results.enter` alone could **create** a fixture or **delete** one, because
-- neither operation is an update and the row policy admits all three writers.
--
-- Creating or removing a fixture is a fixture operation. Setting a Gameweek or
-- a score at creation time still needs the capability that owns that column.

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
    if (new.status <> 'scheduled' or new.home_score is not null or new.away_score is not null)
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
       new.status     is distinct from old.status
    or new.home_score is distinct from old.home_score
    or new.away_score is distinct from old.away_score
    or new.extra_time is distinct from old.extra_time
    or new.penalties  is distinct from old.penalties
    or new.home_pens  is distinct from old.home_pens
    or new.away_pens  is distinct from old.away_pens;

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

drop trigger if exists matches_column_capabilities on matches;
create trigger matches_column_capabilities
  before insert or update or delete on matches
  for each row execute function public.enforce_match_column_capabilities();
