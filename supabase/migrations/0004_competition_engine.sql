-- VFA Platform — Migration 4: competition engine
-- Adds derived match resolution (winner / two-legged aggregate / away-goals /
-- penalties), knockout bracket auto-advancement, completes the head-to-head
-- tie-breaker in standings, and creates player leaderboard views.
-- Everything here is DERIVED: admins enter scores; the system computes outcomes.

-- ---------------------------------------------------------------------------
-- 4.1 Schema tweaks for knockout brackets
--   * Knockout "next round" matches may have TBD participants until winners are
--     known, so home/away team become nullable (the distinct-teams CHECK still
--     passes when either side is NULL).
--   * next_slot records which side of next_match_id a winner advances into.
-- ---------------------------------------------------------------------------
alter table matches alter column home_team_id drop not null;
alter table matches alter column away_team_id drop not null;

alter table matches
  add column if not exists next_slot text
  check (next_slot is null or next_slot in ('home', 'away'));

-- ---------------------------------------------------------------------------
-- 4.2 Match resolution — compute winner_team_id from entered scores.
--   Single-leg: score, then penalties on a draw.
--   Two-legged: aggregate across legs, then away-goals rule (if configured),
--   then penalties. Runs BEFORE write so the stored winner is always derived.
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
  away_goals_rule bool;
begin
  -- winner is always derived; never trust a hand-set value.
  new.winner_team_id := null;

  if new.home_team_id is null or new.away_team_id is null then
    return new; -- TBD bracket slot, nothing to resolve yet
  end if;

  if new.is_two_legged then
    select
      coalesce(sum(case when l.home_team_id = new.home_team_id then l.home_score
                        when l.away_team_id = new.home_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.home_team_id = new.away_team_id then l.home_score
                        when l.away_team_id = new.away_team_id then l.away_score
                        else 0 end), 0),
      -- goals each side scored while playing AWAY (for away-goals rule)
      coalesce(sum(case when l.away_team_id = new.home_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.away_team_id = new.away_team_id then l.away_score
                        else 0 end), 0)
      into agg_home, agg_away, away_home, away_away
    from match_legs l
    where l.match_id = new.id
      and l.home_score is not null
      and l.away_score is not null;

    if new.status = 'played' then
      if agg_home > agg_away then
        new.winner_team_id := new.home_team_id;
      elsif agg_away > agg_home then
        new.winner_team_id := new.away_team_id;
      else
        select coalesce((c.config ->> 'away_goals')::bool, false)
          into away_goals_rule
        from competitions c
        where c.id = new.competition_id;

        if away_goals_rule and away_home <> away_away then
          new.winner_team_id := case
            when away_home > away_away then new.home_team_id
            else new.away_team_id end;
        elsif new.penalties
          and new.home_pens is not null and new.away_pens is not null
          and new.home_pens <> new.away_pens then
          new.winner_team_id := case
            when new.home_pens > new.away_pens then new.home_team_id
            else new.away_team_id end;
        end if;
      end if;
    end if;
  else
    if new.status = 'played'
       and new.home_score is not null and new.away_score is not null then
      if new.home_score > new.away_score then
        new.winner_team_id := new.home_team_id;
      elsif new.away_score > new.home_score then
        new.winner_team_id := new.away_team_id;
      elsif new.penalties
        and new.home_pens is not null and new.away_pens is not null
        and new.home_pens <> new.away_pens then
        new.winner_team_id := case
          when new.home_pens > new.away_pens then new.home_team_id
          else new.away_team_id end;
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger matches_resolve
  before insert or update on matches
  for each row execute function public.trg_match_resolve();

-- ---------------------------------------------------------------------------
-- 4.3 Bracket advancement — push a decided winner into next_match_id's slot.
-- ---------------------------------------------------------------------------
create or replace function public.trg_match_advance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.winner_team_id is not null
     and new.next_match_id is not null
     and new.next_slot is not null
     and (tg_op = 'INSERT'
          or new.winner_team_id is distinct from old.winner_team_id) then
    if new.next_slot = 'home' then
      update matches set home_team_id = new.winner_team_id
        where id = new.next_match_id;
    else
      update matches set away_team_id = new.winner_team_id
        where id = new.next_match_id;
    end if;
  end if;
  return new;
end;
$$;

-- Fires after resolve; alphabetical ordering (advance < recompute < resolve is
-- irrelevant here since resolve is BEFORE). AFTER so the winner is committed.
create trigger matches_advance
  after insert or update on matches
  for each row execute function public.trg_match_advance();

-- ---------------------------------------------------------------------------
-- 4.4 Two-legged legs: editing a leg must re-resolve its parent match.
--   A no-op UPDATE re-fires the parent's resolve + advance + standings triggers.
-- ---------------------------------------------------------------------------
create or replace function public.trg_leg_touch_match()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match_id uuid;
begin
  v_match_id := coalesce(new.match_id, old.match_id);
  update matches set is_two_legged = is_two_legged where id = v_match_id;
  return coalesce(new, old);
end;
$$;

create trigger match_legs_touch_match
  after insert or update or delete on match_legs
  for each row execute function public.trg_leg_touch_match();

-- ---------------------------------------------------------------------------
-- 4.5 Standings recompute WITH head-to-head tie-breaker.
--   Order: points -> goal_diff -> goals_for -> head-to-head (mini-table points
--   among teams tied on all three). Replaces the 0003 ranking block.
-- ---------------------------------------------------------------------------
create or replace function public.recompute_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stage_type stage_type;
begin
  select type into v_stage_type from stages where id = p_stage_id;
  if v_stage_type is null or v_stage_type = 'knockout' then
    return;
  end if;

  delete from standings where stage_id = p_stage_id;

  insert into standings (
    stage_id, group_id, team_id,
    played, won, drawn, lost, goals_for, goals_against, points
  )
  with played_matches as (
    select m.group_id, m.home_team_id, m.away_team_id,
           m.home_score, m.away_score
    from matches m
    where m.stage_id = p_stage_id
      and m.status = 'played'
      and m.home_team_id is not null
      and m.away_team_id is not null
      and m.home_score is not null
      and m.away_score is not null
  ),
  team_rows as (
    select group_id, home_team_id as team_id, home_score as gf, away_score as ga
      from played_matches
    union all
    select group_id, away_team_id as team_id, away_score as gf, home_score as ga
      from played_matches
  )
  select
    p_stage_id, group_id, team_id,
    count(*)                          as played,
    count(*) filter (where gf > ga)   as won,
    count(*) filter (where gf = ga)   as drawn,
    count(*) filter (where gf < ga)   as lost,
    coalesce(sum(gf), 0)              as goals_for,
    coalesce(sum(ga), 0)             as goals_against,
    coalesce(sum(case when gf > ga then 3 when gf = ga then 1 else 0 end), 0)
      as points
  from team_rows
  group by group_id, team_id;

  -- Head-to-head points: for each team, points earned only in matches against
  -- teams that share its identical (points, goal_diff, goals_for) tie group.
  with base as (
    select id, team_id, group_id, points, goal_diff, goals_for
    from standings
    where stage_id = p_stage_id
  ),
  h2h as (
    select me.id,
      coalesce(sum(
        case when tr.gf > tr.ga then 3 when tr.gf = tr.ga then 1 else 0 end
      ), 0) as pts
    from base me
    join base opp
      on me.group_id is not distinct from opp.group_id
      and me.team_id <> opp.team_id
      and me.points = opp.points
      and me.goal_diff = opp.goal_diff
      and me.goals_for = opp.goals_for
    join lateral (
      select m.home_score as gf, m.away_score as ga
        from matches m
        where m.stage_id = p_stage_id and m.status = 'played'
          and m.home_team_id = me.team_id and m.away_team_id = opp.team_id
          and m.home_score is not null and m.away_score is not null
      union all
      select m.away_score as gf, m.home_score as ga
        from matches m
        where m.stage_id = p_stage_id and m.status = 'played'
          and m.away_team_id = me.team_id and m.home_team_id = opp.team_id
          and m.home_score is not null and m.away_score is not null
    ) tr on true
    group by me.id
  ),
  ranked as (
    select b.id,
      row_number() over (
        partition by b.group_id
        order by b.points desc, b.goal_diff desc, b.goals_for desc,
                 coalesce(h.pts, 0) desc
      ) as rnk
    from base b
    left join h2h h on h.id = b.id
  )
  update standings s
  set rank = ranked.rnk
  from ranked
  where s.id = ranked.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4.6 Player leaderboard views (goals / assists / goal involvement).
--   security_invoker so the caller's RLS applies (player_match_stats is public
--   read anyway). Combined-overall and per-competition variants.
-- ---------------------------------------------------------------------------
create or replace view public.player_competition_stats
with (security_invoker = true) as
  select
    ps.player_id,
    ps.competition_id,
    ps.team_id,
    sum(ps.goals)::int              as goals,
    sum(ps.assists)::int            as assists,
    sum(ps.goals + ps.assists)::int as involvement,
    count(*)::int                   as appearances
  from player_match_stats ps
  group by ps.player_id, ps.competition_id, ps.team_id;

create or replace view public.player_overall_stats
with (security_invoker = true) as
  select
    ps.player_id,
    sum(ps.goals)::int              as goals,
    sum(ps.assists)::int            as assists,
    sum(ps.goals + ps.assists)::int as involvement,
    count(*)::int                   as appearances
  from player_match_stats ps
  group by ps.player_id;
