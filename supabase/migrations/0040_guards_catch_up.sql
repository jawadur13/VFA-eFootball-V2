-- VFA Platform — 0040 · guards catch up (audit DATA-9, DATA-10, DATA-14)
--
--   * The matches column guard was written before four columns existed.
--     `penalty_winner_team_id` (0013) decides who wins a level tie and
--     `decider_match_id` (0023) points a tie at the supermatch that settles
--     it; `tie_id` and `leg` (0025) make a match part of a tie. None of them
--     was in a touch-set, so an admin with only gameweeks.manage could change
--     who advances.
--   * Man of the match: 0038 already stopped re-judging a pick on an update
--     that changes neither the pick nor the clubs (DATA-9). What is left is
--     0037's internal-write bypass, which skipped everything — including the
--     rule that a match that is not played has no man of the match. Only the
--     club check is skipped now.
--   * Awards: deleting a player deleted his awards with him (D34 says history
--     is kept), and every edit re-stamped the club — the current one, or the
--     club's current name — so fixing a typo in an old award after a transfer
--     moved it to another club or failed outright.
--
-- No row is rewritten. The new foreign key is added NOT VALID and validated
-- separately; every existing award already points at an existing player.

-- ---------------------------------------------------------------------------
-- 1 · The matches column guard
-- ---------------------------------------------------------------------------
-- Copied from 0034 (keeping its bye exemption on insert). Added:
--   result  — penalty_winner_team_id: who won the shootout is a result, the
--             same as home_pens/away_pens, and a fixture created with one on
--             it is a result being entered.
--   fixture — decider_match_id, tie_id, leg: the shape of the bracket, the
--             same as next_match_id and is_two_legged. decider_match_id is a
--             fixture column and not a result one (as the plan had it)
--             because "Add supermatch" is a fixtures.manage action that
--             creates the match and writes the link; as a result column it
--             would refuse its own link.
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
    -- match, or a shootout winner — is a result being entered, whatever else
    -- it is.
    if (new.status not in ('scheduled', 'bye')
        or new.home_score is not null
        or new.away_score is not null
        or new.motm_player_id is not null
        or new.penalty_winner_team_id is not null)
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
       new.home_team_id     is distinct from old.home_team_id
    or new.away_team_id     is distinct from old.away_team_id
    or new.stage_id         is distinct from old.stage_id
    or new.group_id         is distinct from old.group_id
    or new.round_id         is distinct from old.round_id
    or new.bracket_slot     is distinct from old.bracket_slot
    or new.next_match_id    is distinct from old.next_match_id
    or new.next_slot        is distinct from old.next_slot
    or new.is_two_legged    is distinct from old.is_two_legged
    or new.decider_match_id is distinct from old.decider_match_id
    or new.tie_id           is distinct from old.tie_id
    or new.leg              is distinct from old.leg;

  touches_result :=
       new.status                 is distinct from old.status
    or new.home_score             is distinct from old.home_score
    or new.away_score             is distinct from old.away_score
    or new.extra_time             is distinct from old.extra_time
    or new.penalties              is distinct from old.penalties
    or new.home_pens              is distinct from old.home_pens
    or new.away_pens              is distinct from old.away_pens
    or new.penalty_winner_team_id is distinct from old.penalty_winner_team_id
    or new.motm_player_id         is distinct from old.motm_player_id;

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

-- ---------------------------------------------------------------------------
-- 2 · Man of the match
-- ---------------------------------------------------------------------------
-- Copied from 0038. The internal-write bypass moves below the not-played
-- rule: merge_players (and any later cascade) may repoint a pick without the
-- club check, but nothing may leave a pick on a match that was not played.
-- 0038's short-circuit — an update that changes neither the pick nor the
-- clubs is not judged again — is the DATA-9 fix and stays as it is.
create or replace function public.enforce_motm()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from 'played' then
    new.motm_player_id := null;
    return new;
  end if;

  if new.motm_player_id is null then
    return new;
  end if;

  if public.is_internal_write() then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.motm_player_id is not distinct from old.motm_player_id
     and new.home_team_id is not distinct from old.home_team_id
     and new.away_team_id is not distinct from old.away_team_id then
    return new;
  end if;

  if exists (
    select 1 from public.match_squads(new.id) s
    where s.player_id = new.motm_player_id
  ) then
    return new;
  end if;

  raise exception 'Man of the match must play for one of the two clubs';
end;
$$;

-- ---------------------------------------------------------------------------
-- 3 · Awards keep the club they were given with
-- ---------------------------------------------------------------------------
-- Copied from 0038 (keeping its internal-write bypass). An update that keeps
-- the player, the kind and the Gameweek or competition is not judged again
-- and keeps team_id and club_name exactly as they were stamped — an edit to
-- the note must not move the award to the player's new club, or to the
-- club's new name. The stamp is not editable by hand either.
create or replace function public.enforce_player_award()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  player_team uuid;
begin
  if public.is_internal_write() then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.player_id = old.player_id
     and new.kind = old.kind
     and new.gameweek_id is not distinct from old.gameweek_id
     and new.competition_id is not distinct from old.competition_id then
    new.team_id := old.team_id;
    new.club_name := old.club_name;
    return new;
  end if;

  if new.kind = 'player_of_the_week' then
    select s.team_id into player_team
    from matches m
    cross join lateral public.match_squads(m.id) s
    where m.gameweek_id = new.gameweek_id
      and m.status = 'played'
      and s.player_id = new.player_id
    order by s.priority
    limit 1;

    if player_team is null then
      raise exception 'That player''s club has no played match in this Gameweek';
    end if;
  else
    select ct.team_id into player_team
    from competitions c
    join competition_teams ct on ct.competition_id = c.id
    left join players p on p.id = new.player_id and p.team_id = ct.team_id
    left join roster_memberships r on r.player_id = new.player_id
                                  and r.team_id = ct.team_id
                                  and r.season_id = c.season_id
    where c.id = new.competition_id
      and (p.id is not null or r.id is not null)
    order by (p.id is not null) desc, (r.left_on is null) desc, r.joined_on desc nulls last
    limit 1;

    if player_team is null then
      raise exception 'That player''s club is not in this competition';
    end if;
  end if;

  new.team_id := player_team;
  new.club_name := (select name from teams where id = player_team);

  return new;
end;
$$;

-- A player with an award is part of the record (D34): he is released, retired
-- or merged, never deleted with his awards. merge_players repoints awards
-- before it deletes the merged player, so it is unaffected.
alter table player_awards
  drop constraint if exists player_awards_player_id_fkey,
  add constraint player_awards_player_id_fkey
    foreign key (player_id) references players (id) on delete restrict not valid;

alter table player_awards validate constraint player_awards_player_id_fkey;
