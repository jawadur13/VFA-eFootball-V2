-- VFA Platform — 0013 · who won on penalties, when the shootout score is lost
--
-- `trg_match_resolve` derives every winner and refuses a hand-set one: "The
-- winner is always derived; a hand-set value is never trusted." That rule is
-- right and stays. It has exactly one gap, and the archive walked into it.
--
-- Season 01's semi-final finished FC Narsingdi Blasters 0–0 Ginger FC, and
-- Narsingdi went on to play the final — so they won the shootout. The old
-- database never recorded penalty scores and they are gone for good. The
-- shootout is a fact; its score is not recoverable.
--
-- The two ways out without this column were both bad. Inventing a score would
-- put "Penalties 4–3" on a page, which is a fabrication that reads as a
-- record. Leaving it alone would throw away something that is known — that
-- Narsingdi won — because something else is not.
--
-- So: one nullable column that says who won the shootout, consulted **only**
-- when penalties were played and the scores are absent. Every other winner is
-- still derived, and a value here can never contradict a score, because it is
-- never read when one exists.

alter table matches
  add column if not exists penalty_winner_team_id uuid references teams (id) on delete set null;

comment on column matches.penalty_winner_team_id is
  'Who won the shootout, when the score of it is unknown. Only consulted where penalties is true and home_pens/away_pens are null — a recorded score always wins.';

-- It has to be one of the two clubs playing, and only where a shootout happened.
alter table matches drop constraint if exists matches_penalty_winner_valid;
alter table matches add constraint matches_penalty_winner_valid check (
  penalty_winner_team_id is null
  or (
    penalties
    and penalty_winner_team_id in (home_team_id, away_team_id)
  )
);

-- ---------------------------------------------------------------------------
-- The resolver, with one branch added at the end
-- ---------------------------------------------------------------------------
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
begin
  -- The winner is always derived; a hand-set value is never trusted.
  new.winner_team_id := null;

  if new.is_two_legged then
    -- Aggregate the legs from each side's perspective. `away_home` / `away_away`
    -- count the goals each side scored while playing away, for the away-goals rule.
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
    from match_legs l
    where l.match_id = new.id
      and l.home_score is not null
      and l.away_score is not null;

    -- B1: the summary score of a two-legged tie is DERIVED from its legs, so the
    -- public bracket shows the aggregate and nobody has to hand-type it.
    if legs_scored > 0 then
      new.home_score := agg_home;
      new.away_score := agg_away;
    else
      new.home_score := null;
      new.away_score := null;
    end if;
  end if;

  if new.home_team_id is null or new.away_team_id is null then
    return new;  -- TBD bracket slot or a BYE row: nothing to resolve yet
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

  -- Level: away goals (two-legged, if configured for the competition), then penalties.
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

  -- A shootout whose score was never recorded — an archived season, mostly.
  -- Deliberately last: a recorded score decides it above and this is never
  -- reached, so the two can never disagree.
  if new.penalties and new.penalty_winner_team_id is not null then
    new.winner_team_id := new.penalty_winner_team_id;
  end if;

  return new;
end;
$$;
