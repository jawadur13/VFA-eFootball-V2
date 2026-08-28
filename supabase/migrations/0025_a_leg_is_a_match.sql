-- VFA Platform — 0025 · a leg is a match, a tie is a pairing
--
-- Season 8's Champions League is the first competition here with two-legged
-- ties in it, and it showed that the old model was wrong in three ways at
-- once:
--
--   * a club's record undercounted — Dream Fail Team read 30 matches where
--     they had played 33, and /records said 772 where 778 were played;
--   * a 6–6 aggregate counted as a draw for both clubs, when each had won one
--     leg and lost the other. Two draws that nobody ever played;
--   * half the cup sat in the wrong Gameweek. Quarter Final Playoff Leg 1 was
--     played in Gameweek 11 and shown in 12, because the whole tie carried one
--     Gameweek between them.
--
-- All three come from `match_legs` being a child table rather than a match. So:
--
--   **A leg is a match.** An ordinary `matches` row — its own Gameweek, its own
--   score, its own man of the match, and its own goalscorers when they arrive.
--
--   **A tie is a pairing.** It keeps its `matches` row and `is_two_legged`, but
--   it is a bracket node rather than a game: the aggregate, the winner, the
--   supermatch link and the advancement all live on it, all derived.
--
-- Which leaves one rule for everything that lists football: **a game is any
-- match that is not a tie node.** The bracket uses the opposite. There are no
-- other special cases, which is the point — the alternative kept legs outside
-- `matches`, and `player_match_stats` points at `matches`, so a goal scored in
-- leg 1 could only ever have been attached to the tie.

-- ---------------------------------------------------------------------------
-- 1 · The shape
-- ---------------------------------------------------------------------------
alter table matches
  add column if not exists tie_id uuid references matches (id) on delete cascade,
  add column if not exists leg smallint
    constraint matches_leg_range check (leg between 1 and 2);

comment on column matches.tie_id is
  'The two-legged tie this match is a leg of. Null for every ordinary match.';
comment on column matches.leg is
  'Which leg, 1 or 2. Set together with tie_id and never on its own.';

-- Both or neither: a leg without its tie is an orphan, and a tie_id without a
-- leg number cannot be ordered.
alter table matches drop constraint if exists matches_leg_pair;
alter table matches add constraint matches_leg_pair check (
  (tie_id is null and leg is null) or (tie_id is not null and leg is not null)
);

-- One first leg and one second leg per tie.
create unique index if not exists matches_tie_leg_unique
  on matches (tie_id, leg)
  where tie_id is not null;

create index if not exists matches_tie_idx on matches (tie_id) where tie_id is not null;

-- ---------------------------------------------------------------------------
-- 2 · The aggregate, read from the legs that are now matches
-- ---------------------------------------------------------------------------
-- 0024's function with one region changed: the sums come from child `matches`
-- rows instead of `match_legs`. Everything else — the decider branch, away
-- goals, penalties, the recorded shootout with no score — is untouched.
create or replace function public.trg_match_resolve()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  agg_home int; agg_away int;
  away_home int; away_away int;
  legs_scored int := 0;
  away_goals_rule boolean := false;
  decided_by uuid;
begin
  new.winner_team_id := null;

  if new.is_two_legged then
    -- Each side's total across the legs, and separately the goals each scored
    -- while away, for the away-goals rule.
    select
      coalesce(sum(case when l.home_team_id = new.home_team_id then l.home_score
                        when l.away_team_id = new.home_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.home_team_id = new.away_team_id then l.home_score
                        when l.away_team_id = new.away_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.away_team_id = new.home_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.away_team_id = new.away_team_id then l.away_score
                        else 0 end), 0),
      count(*)
      into agg_home, agg_away, away_home, away_away, legs_scored
    from matches l
    where l.tie_id = new.id
      and l.home_score is not null
      and l.away_score is not null;

    if legs_scored > 0 then
      new.home_score := agg_home;
      new.away_score := agg_away;
    else
      new.home_score := null;
      new.away_score := null;
    end if;
  end if;

  if new.home_team_id is null or new.away_team_id is null then
    return new;
  end if;

  if new.status <> 'played'
     or new.home_score is null or new.away_score is null then
    return new;
  end if;

  if new.home_score > new.away_score then
    new.winner_team_id := new.home_team_id;
    return new;
  elsif new.away_score > new.home_score then
    new.winner_team_id := new.away_team_id;
    return new;
  end if;

  -- Level. A decider that was played settles it ahead of any rule (0023).
  if new.decider_match_id is not null then
    select m.winner_team_id into decided_by
    from matches m
    where m.id = new.decider_match_id
      and m.status = 'played';
    if decided_by is not null then
      new.winner_team_id := decided_by;
      return new;
    end if;
  end if;

  if new.is_two_legged then
    select coalesce((c.config ->> 'away_goals')::boolean, false)
      into away_goals_rule
    from competitions c
    where c.id = new.competition_id;

    if away_goals_rule and away_home <> away_away then
      new.winner_team_id := case when away_home > away_away
                                 then new.home_team_id else new.away_team_id end;
      return new;
    end if;
  end if;

  if new.penalties
     and new.home_pens is not null and new.away_pens is not null
     and new.home_pens <> new.away_pens then
    new.winner_team_id := case when new.home_pens > new.away_pens
                               then new.home_team_id else new.away_team_id end;
    return new;
  end if;

  -- 0013: a shootout whose score was never recorded.
  if new.penalties and new.penalty_winner_team_id is not null then
    new.winner_team_id := new.penalty_winner_team_id;
  end if;

  return new;
end;
$$;

/*
  A leg being scored has to reach its tie.

  `match_legs_touch_match` did this when legs were a child table. Same idea,
  same no-op update: setting a column to its own value still fires the before
  trigger, which recomputes the aggregate and lets the advancement trigger
  carry the winner forward.
*/
create or replace function public.trg_leg_touches_tie()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  parent uuid := coalesce(new.tie_id, old.tie_id);
begin
  if parent is not null then
    update matches set tie_id = tie_id where id = parent;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists matches_leg_touches_tie on matches;
create trigger matches_leg_touches_tie
  after insert or update of home_score, away_score, status or delete on matches
  for each row execute function public.trg_leg_touches_tie();

-- ---------------------------------------------------------------------------
-- 3 · The legs that already exist become matches
-- ---------------------------------------------------------------------------
set local role service_role;

/*
  Leg 1 was played the Gameweek before leg 2, in all three rounds of Season
  8's cup — Playoff 11 and 12, Quarter Final 13 and 14, Semi Final 16 and 17.
  The tie carries leg 2's Gameweek today, so leg 1 is the Gameweek before it.
  Asserted afterwards rather than assumed.
*/
insert into matches (
  competition_id, stage_id, round_id, group_id, gameweek_id,
  home_team_id, away_team_id, home_score, away_score,
  status, tie_id, leg
)
select
  tie.competition_id,
  tie.stage_id,
  tie.round_id,
  tie.group_id,
  case
    when l.leg = 2 then tie.gameweek_id
    else (
      select g.id from gameweeks g
      where g.season_id = (select season_id from competitions where id = tie.competition_id)
        and g.number = (select number - 1 from gameweeks where id = tie.gameweek_id)
    )
  end,
  l.home_team_id,
  l.away_team_id,
  l.home_score,
  l.away_score,
  case when l.home_score is null or l.away_score is null then 'scheduled' else 'played' end::match_status,
  l.match_id,
  l.leg
from match_legs l
join matches tie on tie.id = l.match_id;

do $$
declare missing int;
begin
  select count(*) into missing from matches where tie_id is not null and gameweek_id is null;
  if missing > 0 then
    raise exception '% legs have no Gameweek', missing;
  end if;
end;
$$;

-- The child table is dropped in 0026, which runs as the owner: `set local role
-- service_role` above holds to the end of this transaction, and the service
-- role does not own the table.
