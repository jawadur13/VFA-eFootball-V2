-- VFA Platform — 0038 · transfers keep history
-- (audit DOM-5, DATA-13, DATA-15, DOM-12)
--
-- Four things were wrong with how a move was recorded and read back:
--
--   * The app closed and opened `roster_memberships` with dates only, while
--     `played_for_at` reads Gameweek ids, and it did so in several requests
--     whose errors it ignored. A captain who moved kept `captain_rank`, which
--     collided with the new club's captain and left him with no open spell.
--   * Man of the match and scorers were checked against the club a player is
--     at today, so after a transfer nobody could enter his goals for the old
--     club, and the database's own current-club shortcut accepted a player
--     for matches played before he joined.
--   * `player_match_stats.competition_id` and `team_id` came from the client
--     unchecked, so a row could name another competition (and dodge the
--     closed-season lock) or a club that was not in the match.
--   * An award needed a current club, so after "Release all squads" no past
--     award could be given.
--
-- One rule now answers "who could have played in this match": match_squads().
-- Everything else asks it. No existing row is rewritten: memberships recorded
-- with dates and no Gameweek ids stay as they are and are read as open-ended,
-- exactly as played_for_at has read them since 0029.

-- ---------------------------------------------------------------------------
-- 1 · Who could have played in this match, and for whom
-- ---------------------------------------------------------------------------
/*
  Every (player, club) pair that may appear in this match, with a priority for
  when one player could be either side (only possible with memberships that
  carry no Gameweek ids):

    1  a spell at the club that covers the match's Gameweek — played_for_at's
       rule, kept as it is. An open end reaches for ever.
    2  the player's current club, unless his open spell there began in a
       later Gameweek than the match. This is the current-club shortcut that
       enforce_motm has had since 0015, now refusing a player who joined after
       the match was played.
    3  a match with no Gameweek (the archive): any spell at the club in the
       match's season, because there is nothing finer to compare.

  Security definer because roster_memberships is read through RLS (public read
  today, but this must not depend on it) and it is called from triggers.
*/
create or replace function public.match_squads(p_match uuid)
returns table (player_id uuid, team_id uuid, priority int)
language sql
stable
security definer
set search_path = public
as $$
  with m as (
    select mt.id,
           mt.home_team_id,
           mt.away_team_id,
           g.number as gw,
           coalesce(g.season_id, c.season_id) as season_id
    from matches mt
    join competitions c on c.id = mt.competition_id
    left join gameweeks g on g.id = mt.gameweek_id
    where mt.id = p_match
  )
  select r.player_id, r.team_id, 1
  from m
  join roster_memberships r on r.season_id = m.season_id
                           and r.team_id in (m.home_team_id, m.away_team_id)
  left join gameweeks jg on jg.id = r.joined_gameweek_id
  left join gameweeks lg on lg.id = r.left_gameweek_id
  where m.gw is not null
    and (jg.number is null or jg.number <= m.gw)
    and (lg.number is null or lg.number >= m.gw)

  union

  select p.id, p.team_id, 2
  from m
  join players p on p.team_id in (m.home_team_id, m.away_team_id)
  where not exists (
    select 1
    from roster_memberships r
    join gameweeks jg on jg.id = r.joined_gameweek_id
    where r.player_id = p.id
      and r.team_id = p.team_id
      and r.season_id = m.season_id
      and r.left_on is null
      and m.gw is not null
      and jg.number > m.gw
  )

  union

  select r.player_id, r.team_id, 3
  from m
  join roster_memberships r on r.season_id = m.season_id
                           and r.team_id in (m.home_team_id, m.away_team_id)
  where m.gw is null;
$$;

comment on function public.match_squads(uuid) is
  'Every (player, club) pair that could have played in this match. Internal: the app calls players_at_match / club_at_match.';

revoke all on function public.match_squads(uuid) from public, anon, authenticated;

-- One club per player, for the admin match screen: the best-evidenced one.
create or replace function public.players_at_match(p_match uuid)
returns table (player_id uuid, team_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (s.player_id) s.player_id, s.team_id
  from public.match_squads(p_match) s
  order by s.player_id, s.priority, s.team_id;
$$;

comment on function public.players_at_match(uuid) is
  'The players who could have played in this match, each with the club they played for.';

/*
  The club a player played for in this match, or null if neither. A wrapper
  rather than a grant on played_for_at, which 0033 revoked from clients on
  purpose: this one only answers about one of the match's own two clubs and
  reads nothing that is not already public.
*/
create or replace function public.club_at_match(p_player uuid, p_match uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.team_id
  from public.players_at_match(p_match) s
  where s.player_id = p_player;
$$;

comment on function public.club_at_match(uuid, uuid) is
  'The club this player played for in this match: home, away or null.';

revoke all on function public.players_at_match(uuid) from public, anon;
revoke all on function public.club_at_match(uuid, uuid) from public, anon;
grant execute on function public.players_at_match(uuid) to authenticated;
grant execute on function public.club_at_match(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2 · A stats row takes its competition from its match, and its club must
--     have been the player's in that match
-- ---------------------------------------------------------------------------
/*
  Named to sort before player_match_stats_season_lock: BEFORE triggers run in
  name order, so the lock sees the derived competition and a crafted one can
  no longer dodge it.

  A row that keeps its match, player and club on update is not judged again.
  It was accepted when written, and correcting the number of goals in an
  archive match must not depend on memberships that predate Gameweek ids.
*/
create or replace function public.enforce_player_match_stats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match matches%rowtype;
begin
  select * into v_match from matches where id = new.match_id;
  if v_match.id is null then
    raise exception 'Match not found';
  end if;

  new.competition_id := v_match.competition_id;

  -- merge_players repoints rows at the kept player; it judges nothing.
  if public.is_internal_write() then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and new.match_id = old.match_id
     and new.player_id = old.player_id
     and new.team_id = old.team_id then
    return new;
  end if;

  if new.team_id is distinct from v_match.home_team_id
     and new.team_id is distinct from v_match.away_team_id then
    raise exception 'That player did not play for that club in this match';
  end if;

  if public.is_service_role() then
    return new;
  end if;

  if not exists (
    select 1 from public.match_squads(new.match_id) s
    where s.player_id = new.player_id and s.team_id = new.team_id
  ) then
    raise exception 'That player did not play for that club in this match';
  end if;

  return new;
end;
$$;

drop trigger if exists player_match_stats_club_guard on player_match_stats;
create trigger player_match_stats_club_guard
  before insert or update on player_match_stats
  for each row execute function public.enforce_player_match_stats();

-- ---------------------------------------------------------------------------
-- 3 · Man of the match, against the squads of the day
-- ---------------------------------------------------------------------------
-- Copied from 0037 (keeping its internal-write bypass). The current-club test
-- and the played_for_at test become one question to match_squads, whose
-- current-club branch refuses a player who joined after the match. An update
-- that changes neither the pick nor the clubs is not judged again, so an old
-- match whose pick predates this rule can still have its score corrected.
create or replace function public.enforce_motm()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_internal_write() then
    return new;
  end if;

  if new.status is distinct from 'played' then
    new.motm_player_id := null;
    return new;
  end if;

  if new.motm_player_id is null then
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
-- 4 · Awards: the club as it was, and its name as it was
-- ---------------------------------------------------------------------------
alter table player_awards add column if not exists club_name text;

comment on column player_awards.club_name is
  'The club''s name when the award was given. Null on awards given before 0038; pages fall back to the club''s current name.';

-- Copied from 0037 (keeping its internal-write bypass). A player of the week
-- is judged by the Gameweek's squads, not today's; a player of the tournament
-- by any club he was at in the competition's season (his current one first).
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

-- ---------------------------------------------------------------------------
-- 5 · A move is one write
-- ---------------------------------------------------------------------------
/*
  Moves a player to a club, or releases him when p_to_team is null, in one
  transaction: his open spells in the active season close with today's date
  in Dhaka and the current Gameweek, a new one opens at the new club with the
  same, and captain_rank is cleared — an armband does not travel, and keeping
  it collided with the new club's captain.

  Also used right after creating a player: when he is already at p_to_team the
  only thing done is opening a spell if he has none.

  Security definer so the spells and the player change together; gated on
  players.manage as its first act, the same capability the table policies ask.
*/
create or replace function public.transfer_player(p_player uuid, p_to_team uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_player   players%rowtype;
  v_season   uuid;
  v_gameweek uuid;
  v_today    date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not public.has_capability('players.manage') then
    raise exception 'Permission denied: moving players needs the players.manage capability';
  end if;

  select * into v_player from players where id = p_player for update;
  if v_player.id is null then
    raise exception 'Player not found.';
  end if;
  if p_to_team is not null and not exists (select 1 from teams where id = p_to_team) then
    raise exception 'Club not found.';
  end if;
  if p_to_team is not null and v_player.status = 'retired' then
    raise exception '% is retired. Reinstate them first.', v_player.name;
  end if;

  select id into v_season from seasons where status = 'active';
  if v_season is not null then
    select id into v_gameweek from gameweeks where season_id = v_season and is_current;
  end if;

  if v_player.team_id is distinct from p_to_team then
    update players
       set team_id = p_to_team,
           captain_rank = null
     where id = p_player;
  end if;

  if v_season is null then
    return;
  end if;

  update roster_memberships
     set left_on = greatest(v_today, joined_on),
         left_gameweek_id = v_gameweek
   where season_id = v_season
     and player_id = p_player
     and left_on is null
     and team_id is distinct from p_to_team;

  if p_to_team is not null and not exists (
    select 1 from roster_memberships
    where season_id = v_season and player_id = p_player
      and team_id = p_to_team and left_on is null
  ) then
    insert into roster_memberships (
      season_id, team_id, player_id, name, position, jersey_no,
      joined_on, joined_gameweek_id
    ) values (
      v_season, p_to_team, p_player, v_player.name, v_player.position, v_player.jersey_no,
      v_today, v_gameweek
    );
  end if;
end;
$$;

comment on function public.transfer_player(uuid, uuid) is
  'Move a player to a club (or release him with null) and record it in roster_memberships, as one write.';

revoke all on function public.transfer_player(uuid, uuid) from public, anon;
grant execute on function public.transfer_player(uuid, uuid) to authenticated;
