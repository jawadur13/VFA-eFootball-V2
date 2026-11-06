-- VFA Platform — 0036 · a tie needs both legs played (audit DOM-3)
--
-- `trg_match_resolve` summed every leg that had a score, whatever its status,
-- and named a winner as soon as the tie was marked played. So a tie could be
-- settled after leg 1 (3–0, leg 2 still to come — winner already through), and
-- a live leg's running score was counted in the aggregate as if it were final.
--
-- Now:
--   * the aggregate sums only legs whose status is `played`;
--   * the winner is set only when both legs are played (`legs_played = 2`).
--     Until then the aggregate so far is still shown, and no winner is named —
--     not by the score, the decider, away goals or penalties.
--
-- Copied from its latest definition (0025_a_leg_is_a_match.sql); the two
-- marked regions are the only change. A tie whose winner came from its decider
-- still resolves: both its legs are played. No rows are touched by this
-- migration — a tie re-resolves only when it or one of its legs is next saved.

create or replace function public.trg_match_resolve()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  agg_home int; agg_away int;
  away_home int; away_away int;
  legs_played int := 0;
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
      into agg_home, agg_away, away_home, away_away, legs_played
    from matches l
    where l.tie_id = new.id
      -- 0036: only played legs count. A live leg's running score is not a
      -- result, and a scheduled leg with a score typed in early is not either.
      and l.status = 'played'
      and l.home_score is not null
      and l.away_score is not null;

    if legs_played > 0 then
      new.home_score := agg_home;
      new.away_score := agg_away;
    else
      new.home_score := null;
      new.away_score := null;
    end if;

    -- 0036: a tie is settled by two played legs, not one. The aggregate so far
    -- is shown; the winner, the decider and the rules all wait for leg 2.
    if legs_played < 2 then
      return new;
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
