-- VFA Platform — 0024 · putting back what 0023 knocked out
--
-- 0023 added the decider branch to `trg_match_resolve` by copying the function
-- body out of **0002** and editing it. 0013 had since added a branch of its
-- own — `penalty_winner_team_id`, for an archived shootout whose score was
-- never recorded — and copying from the older file silently dropped it.
--
-- `engine-check` caught it immediately: "a shootout with no score still names
-- its winner" went red. Nothing reached the site, and no data was lost; the
-- column and its constraint were untouched and only the function forgot to
-- read them.
--
-- This is the same mistake as 0015, which re-declared a function from 0003 and
-- lost 0010's insert and delete branches. The lesson both times: before
-- `create or replace` on anything, grep the migrations for every file that
-- has already replaced it. The newest definition is the one to edit, not the
-- one that reads most cleanly.
--
-- The function below is 0013's, with 0023's decider branch inserted where it
-- belongs — ahead of away goals and penalties, because what was played beats
-- what was configured.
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

    -- B1: the summary score of a two-legged tie is DERIVED from its legs.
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

  -- Level. A decider that was actually played settles it, ahead of any rule:
  -- it is what happened rather than what was configured (0023).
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

  -- Then away goals (two-legged, if configured for the competition).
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

  -- 0013: a shootout whose score was never recorded — an archived season,
  -- mostly. Deliberately last: a recorded score decides it above and this is
  -- never reached, so the two can never disagree.
  if new.penalties and new.penalty_winner_team_id is not null then
    new.winner_team_id := new.penalty_winner_team_id;
  end if;

  return new;
end;
$$;
