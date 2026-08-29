-- VFA Platform — 0029 · Season 8 had a transfer window
--
-- Eleven players changed club after Gameweek 9, and until now the database
-- could not say so: `players.team_id` holds where a player is *today*, and
-- nothing recorded where they were before.
--
-- It surfaced while reading the season's goal data. Eight matches name a man of
-- the match who, by today's squads, played for neither of the two clubs — and
-- every one of those eight is in Gameweeks 2 to 9, before the window. Checked
-- against the source row by row: all eleven appear at their old club in
-- Gameweeks 1–9 only and at their new club in 10–17 only, with no overlap
-- anywhere. The rule is exact.
--
-- So two things change.
--
--   1 · The eleven transfers go into `roster_memberships`, which has carried
--       `joined_gameweek_id` and `left_gameweek_id` since it was created and
--       has never had them filled in. A membership per club per spell.
--
--   2 · `enforce_motm` stops asking "is this player at one of these two clubs
--       **now**" and starts asking "**was** this player at one of them when
--       this match was played".
--
-- The second is deliberately a *widening*. The current-club test still passes
-- on its own, so nothing that works today stops working; the membership test is
-- an additional way to say yes. A pick made from the two squads in front of you
-- is still accepted, and one made from the squads as they were is accepted too.

-- ---------------------------------------------------------------------------
-- 1 · Was this player at this club when the match was played?
-- ---------------------------------------------------------------------------
create or replace function public.played_for_at(
  player uuid,
  club uuid,
  match uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from matches m
    join gameweeks g on g.id = m.gameweek_id
    join roster_memberships r on r.player_id = played_for_at.player
                             and r.team_id = played_for_at.club
                             and r.season_id = g.season_id
    left join gameweeks jg on jg.id = r.joined_gameweek_id
    left join gameweeks lg on lg.id = r.left_gameweek_id
    where m.id = played_for_at.match
      -- An open end means the spell reaches that way for ever: a membership
      -- with no joined Gameweek started before the season, and one with no
      -- left Gameweek has not ended.
      and (jg.number is null or jg.number <= g.number)
      and (lg.number is null or lg.number >= g.number)
  );
$$;

comment on function public.played_for_at(uuid, uuid, uuid) is
  'Did this player belong to this club in the Gameweek this match was played in?';

-- ---------------------------------------------------------------------------
-- 2 · The man of the match, checked against the squads of the day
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
    Two ways to be eligible, and either will do.

    The first is the original test and the one that matters when an admin is
    picking: the player is at one of the two clubs now, which is what the form
    in front of them offers.

    The second is for history. Season 8's window moved eleven players after
    Gameweek 9, and a man of the match from Gameweek 5 belongs to the squad as
    it was — refusing it would be refusing to record something that happened.
  */
  if motm_team is not null
     and motm_team in (new.home_team_id, new.away_team_id) then
    return new;
  end if;

  if public.played_for_at(new.motm_player_id, new.home_team_id, new.id)
     or public.played_for_at(new.motm_player_id, new.away_team_id, new.id) then
    return new;
  end if;

  raise exception 'Man of the match must play for one of the two clubs';
end;
$$;

-- ---------------------------------------------------------------------------
-- 3 · Season 8's window, as it happened
-- ---------------------------------------------------------------------------
set local role service_role;

do $$
declare
  season_8 uuid;
  gw_first uuid;
  gw_last_before uuid;
  gw_first_after uuid;
  left_date date;
  join_date date;
  moved int := 0;
  m record;
begin
  select id into season_8 from seasons where number = 8;
  if season_8 is null then
    raise exception 'no Season 8';
  end if;

  select id into gw_first from gameweeks where season_id = season_8 and number = 1;
  select id, deadline::date into gw_last_before, left_date
    from gameweeks where season_id = season_8 and number = 9;
  select id, start_date into gw_first_after, join_date
    from gameweeks where season_id = season_8 and number = 10;

  if gw_first is null or gw_last_before is null or gw_first_after is null then
    raise exception 'Season 8 is missing Gameweek 1, 9 or 10';
  end if;

  for m in
    select *
    from (values
      ('Declan Rice',           'The Destroyers FC'),
      ('Luis Suárez',           'Scarlet Shield XI'),
      ('Gianfranco Zola',       'Wretchedly Terrible FC'),
      ('Karl-Heinz Rummenigge', 'Blaze Dominion FC'),
      ('Johan Cruyff',          'Blaze Dominion FC'),
      ('Hristo Stoichkov',      'Blaze Dominion FC'),
      ('Cristiano Ronaldo',     'The Hate Central FC'),
      ('Lionel Messi',          'The Destroyers FC'),
      ('Kylian Mbappé',         'The Destroyers FC'),
      ('Michael Olise',         'Beast Era FC'),
      ('Javier Zanetti',        'Mystic Spyder')
    ) as t(player_name, old_club)
  loop
    declare
      p record;
      old_team uuid;
    begin
      select id, name, position, jersey_no, team_id
        into p
      from players
      where name = m.player_name;

      select id into old_team from teams where name = m.old_club;

      if p.id is null then
        raise exception 'no player called %', m.player_name;
      end if;
      if old_team is null then
        raise exception 'no club called %', m.old_club;
      end if;
      if old_team = p.team_id then
        raise exception '% is already at %, so there was no transfer', m.player_name, m.old_club;
      end if;

      -- The spell they are in now started at Gameweek 10.
      update roster_memberships
      set joined_gameweek_id = gw_first_after,
          joined_on = join_date
      where season_id = season_8
        and player_id = p.id
        and team_id = p.team_id;

      -- And the one before it ran from the start of the season to Gameweek 9.
      insert into roster_memberships (
        season_id, team_id, player_id, name, position, jersey_no,
        joined_on, left_on, joined_gameweek_id, left_gameweek_id
      )
      select season_8, old_team, p.id, p.name, p.position, p.jersey_no,
             (select start_date from gameweeks where id = gw_first),
             left_date, gw_first, gw_last_before
      where not exists (
        select 1 from roster_memberships
        where season_id = season_8 and player_id = p.id and team_id = old_team
      );

      moved := moved + 1;
    end;
  end loop;

  if moved <> 11 then
    raise exception 'expected 11 transfers, recorded %', moved;
  end if;
end;
$$;
