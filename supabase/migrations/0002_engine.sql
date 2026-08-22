-- VFA Platform — 0002 · competition engine
--
-- Everything here is DERIVED. Admins enter raw scores and goals/assists; the
-- database computes winners, aggregates, bracket progression and standings.
-- Fixes carried in from the audit: B1 (aggregate write-back), B2 (advancement
-- retraction), D19–D21 (manual tie resolution).
--
-- Trigger order on `matches`:
--   BEFORE  matches_resolve             derives home/away score (2-leg) + winner
--   AFTER   matches_advance             pushes/retracts the winner in the bracket
--   AFTER   matches_recompute_standings rebuilds the affected stage table

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
-- Cascading writes made BY these triggers (advancing a bracket winner, pruning a
-- stale override) must not be judged against the caller's capabilities — a
-- results-only admin legitimately causes a fixture row to change downstream.
-- The flag is transaction-local, so it cannot leak between statements.
create or replace function public.is_internal_write()
returns boolean
language sql
stable
as $$
  select coalesce(current_setting('vfa.internal_write', true), 'off') = 'on';
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger rule_nodes_touch_updated_at
  before update on rule_nodes
  for each row execute function public.touch_updated_at();

-- Rulebook depth must always be parent.depth + 1 (spec 08 §2).
create or replace function public.enforce_rule_node_depth()
returns trigger language plpgsql as $$
declare parent_depth int;
begin
  if new.parent_id is null then
    new.depth := 0;
  else
    select depth into parent_depth from rule_nodes where id = new.parent_id;
    if parent_depth is null then
      raise exception 'Parent rule node % does not exist', new.parent_id;
    end if;
    new.depth := parent_depth + 1;
    if new.depth > 3 then
      raise exception 'Rule points can nest four levels deep at most (1.2.3.4)';
    end if;
  end if;
  return new;
end;
$$;

create trigger rule_nodes_depth_guard
  before insert or update of parent_id on rule_nodes
  for each row execute function public.enforce_rule_node_depth();

-- ---------------------------------------------------------------------------
-- Match resolution — winner, two-legged aggregate, away goals, penalties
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
  end if;

  return new;
end;
$$;

create trigger matches_resolve
  before insert or update on matches
  for each row execute function public.trg_match_resolve();

-- ---------------------------------------------------------------------------
-- Bracket progression — push the winner forward, and RETRACT when it changes
-- ---------------------------------------------------------------------------
-- B2: the old implementation only ever pushed. Clearing a score or flipping a
-- match back to `scheduled` left the already-advanced team sitting in the next
-- round, and the error propagated down the bracket.
create or replace function public.trg_match_advance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and old.winner_team_id is not null
     and old.next_match_id is not null
     and old.next_slot is not null
     and (new.winner_team_id is distinct from old.winner_team_id
          or new.next_match_id is distinct from old.next_match_id
          or new.next_slot   is distinct from old.next_slot) then
    -- Only clear the slot if it still holds the team we put there, so a manual
    -- override downstream is never wiped.
    perform set_config('vfa.internal_write', 'on', true);
    if old.next_slot = 'home' then
      update matches set home_team_id = null
        where id = old.next_match_id and home_team_id = old.winner_team_id;
    else
      update matches set away_team_id = null
        where id = old.next_match_id and away_team_id = old.winner_team_id;
    end if;
    perform set_config('vfa.internal_write', 'off', true);
  end if;

  if new.winner_team_id is not null
     and new.next_match_id is not null
     and new.next_slot is not null then
    perform set_config('vfa.internal_write', 'on', true);
    if new.next_slot = 'home' then
      update matches set home_team_id = new.winner_team_id
        where id = new.next_match_id
          and home_team_id is distinct from new.winner_team_id;
    else
      update matches set away_team_id = new.winner_team_id
        where id = new.next_match_id
          and away_team_id is distinct from new.winner_team_id;
    end if;
    perform set_config('vfa.internal_write', 'off', true);
  end if;

  return new;
end;
$$;

create trigger matches_advance
  after insert or update on matches
  for each row execute function public.trg_match_advance();

-- Editing a leg must re-resolve its parent tie. A no-op update re-fires the
-- parent's resolve → advance → recompute chain.
create or replace function public.trg_leg_touch_match()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_match_id uuid;
begin
  if tg_op = 'DELETE' then
    v_match_id := old.match_id;
  else
    v_match_id := new.match_id;
  end if;

  update matches set is_two_legged = is_two_legged where id = v_match_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger match_legs_touch_match
  after insert or update or delete on match_legs
  for each row execute function public.trg_leg_touch_match();

-- ---------------------------------------------------------------------------
-- Standings — rebuilt from played matches, ranked with head-to-head and the
-- admin's manual decision as the last resort (D5/D19–D21)
-- ---------------------------------------------------------------------------

-- Ranking pass, split out so a change to the manual override can re-rank
-- without rebuilding every row.
create or replace function public.rank_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  drop table if exists _vfa_rank;

  create temp table _vfa_rank as
  with base as (
    select s.id, s.team_id, s.group_id, s.points, s.goal_diff, s.goals_for
    from standings s
    where s.stage_id = p_stage_id
  ),
  -- Head-to-head points earned only against teams identical on points, GD and GF.
  h2h as (
    select me.id,
           coalesce(sum(case when tr.gf > tr.ga then 3
                             when tr.gf = tr.ga then 1
                             else 0 end), 0) as pts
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
  )
  select b.id, b.team_id, b.group_id, b.points, b.goal_diff, b.goals_for,
         coalesce(h.pts, 0) as h2h_pts
  from base b
  left join h2h h on h.id = b.id;

  -- D20: an override only means something while its teams are still exactly
  -- level. Once a result separates them, discard it automatically.
  perform set_config('vfa.pruning_overrides', 'on', true);
  perform set_config('vfa.internal_write', 'on', true);

  delete from standings_overrides o
  where o.stage_id = p_stage_id
    and not exists (
      select 1
      from _vfa_rank mine
      join _vfa_rank peer
        on peer.group_id is not distinct from mine.group_id
       and peer.team_id <> mine.team_id
       and peer.points   = mine.points
       and peer.goal_diff = mine.goal_diff
       and peer.goals_for = mine.goals_for
       and peer.h2h_pts   = mine.h2h_pts
      where mine.team_id = o.team_id
        and mine.group_id is not distinct from o.group_id
    );

  perform set_config('vfa.pruning_overrides', 'off', true);
  perform set_config('vfa.internal_write', 'off', true);

  -- points → GD → GF → head-to-head → admin decision → team name (stable).
  with ranked as (
    select r.id,
           row_number() over (
             partition by r.group_id
             order by r.points desc,
                      r.goal_diff desc,
                      r.goals_for desc,
                      r.h2h_pts desc,
                      coalesce(o.position, 2147483647),
                      t.name
           ) as rnk
    from _vfa_rank r
    join teams t on t.id = r.team_id
    left join standings_overrides o
      on o.stage_id = p_stage_id
     and o.team_id = r.team_id
     and o.group_id is not distinct from r.group_id
  )
  update standings s
     set rank = ranked.rnk
    from ranked
   where s.id = ranked.id;

  drop table if exists _vfa_rank;
end;
$$;

create or replace function public.recompute_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_stage_type stage_type;
begin
  select type into v_stage_type from stages where id = p_stage_id;

  -- Knockout stages have no table; progression is winner_team_id + next_match_id.
  if v_stage_type is null or v_stage_type = 'knockout' then
    delete from standings where stage_id = p_stage_id;
    return;
  end if;

  delete from standings where stage_id = p_stage_id;

  insert into standings (
    stage_id, group_id, team_id,
    played, won, drawn, lost, goals_for, goals_against, points
  )
  with played_matches as (
    select m.group_id, m.home_team_id, m.away_team_id, m.home_score, m.away_score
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
    p_stage_id,
    group_id,
    team_id,
    count(*),
    count(*) filter (where gf > ga),
    count(*) filter (where gf = ga),
    count(*) filter (where gf < ga),
    coalesce(sum(gf), 0),
    coalesce(sum(ga), 0),
    coalesce(sum(case when gf > ga then 3 when gf = ga then 1 else 0 end), 0)
  from team_rows
  group by group_id, team_id;

  perform public.rank_stage_standings(p_stage_id);
end;
$$;

create or replace function public.trg_match_recompute_standings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recompute_stage_standings(old.stage_id);
    return old;
  end if;

  perform public.recompute_stage_standings(new.stage_id);

  -- A match moved between stages leaves the old table stale.
  if tg_op = 'UPDATE' and new.stage_id is distinct from old.stage_id then
    perform public.recompute_stage_standings(old.stage_id);
  end if;

  return new;
end;
$$;

create trigger matches_recompute_standings
  after insert or update or delete on matches
  for each row execute function public.trg_match_recompute_standings();

-- Setting or clearing a manual decision re-ranks the table immediately. The
-- guard stops the prune inside rank_stage_standings() from recursing.
create or replace function public.trg_override_rerank()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_stage_id uuid;
begin
  if tg_op = 'DELETE' then
    v_stage_id := old.stage_id;
  else
    v_stage_id := new.stage_id;
  end if;

  -- Skip when the delete came from the prune inside rank_stage_standings().
  if coalesce(current_setting('vfa.pruning_overrides', true), 'off') = 'on' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  perform public.rank_stage_standings(v_stage_id);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger standings_overrides_rerank
  after insert or update or delete on standings_overrides
  for each row execute function public.trg_override_rerank();
