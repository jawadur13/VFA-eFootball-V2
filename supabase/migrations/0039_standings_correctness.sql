-- VFA Platform — 0039 · standings correctness (audit DATA-6, DATA-8, DOM-13)
--
-- Three things were wrong with how a table is rebuilt:
--
--   * Only clubs with a played match had a row. A table was empty at the start
--     of a season, a club yet to play was missing from it, and a points
--     deduction on that club had no row to land on and was lost.
--   * Two result saves in the same stage at the same moment both deleted the
--     stage's rows and inserted them again, and the second collided on the
--     unique index (or deadlocked). A rebuild now takes a lock on its stage
--     first, so the second waits for the first to commit.
--   * Every change to a match rebuilt its stage — setting a Gameweek, picking
--     a man of the match — so "set week" on 40 matches meant 40 rebuilds. The
--     trigger now fires only on the columns a table is made of.
--
-- No table is rebuilt here. Existing standings change only the next time a
-- result in their stage changes, and a stage where every club has played
-- rebuilds to exactly the rows it has now (test/db/standings-correctness).

-- ---------------------------------------------------------------------------
-- 1 · The rebuild: every participant, under the stage's lock
-- ---------------------------------------------------------------------------
-- Copied from 0012. Two changes: the advisory lock, and the rows for clubs
-- that have not played.
--
-- Who takes part is the same answer the fixture generator gives: the
-- competition's clubs for a league or swiss stage, each group's clubs for a
-- group stage. A club already in the table from a played match keeps exactly
-- that row; a participant is only added when it has no row in the stage at
-- all, so the seeding can never put a club in a second group or duplicate it.
-- In a league or swiss stage a club with an adjustment and nothing else is
-- seeded too, so a deduction always has somewhere to show; in a group stage
-- group_teams already seeds every club, in its own group.
create or replace function public.recompute_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_stage_type stage_type;
begin
  -- One rebuild of a stage at a time. Transaction-scoped, so it is released
  -- at commit or rollback; re-entrant, so the re-rank below takes it again
  -- without waiting on itself.
  perform pg_advisory_xact_lock(hashtext(p_stage_id::text));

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
  ),
  participants as (
    select null::uuid as group_id, ct.team_id
      from stages s
      join competition_teams ct on ct.competition_id = s.competition_id
     where s.id = p_stage_id
       and v_stage_type in ('league', 'swiss')
    union
    select g.id, gt.team_id
      from groups g
      join group_teams gt on gt.group_id = g.id
     where g.stage_id = p_stage_id
       and v_stage_type = 'group'
    -- A league or swiss club with only an adjustment. Only one with no group,
    -- the only kind apply_stage_adjustments can land on a league row. Not for
    -- group stages: a group's clubs are all seeded from group_teams above, and
    -- an adjustment's own group_id (null, or a group the club is not in)
    -- would otherwise seed a second row in a group that does not hold it.
    union
    select null::uuid, a.team_id
      from standings_adjustments a
     where a.stage_id = p_stage_id
       and a.group_id is null
       and v_stage_type in ('league', 'swiss')
  ),
  entries as (
    select distinct group_id, team_id from team_rows
    union
    select p.group_id, p.team_id
      from participants p
     where not exists (select 1 from team_rows tr where tr.team_id = p.team_id)
  )
  select
    p_stage_id,
    e.group_id,
    e.team_id,
    count(tr.team_id),
    count(*) filter (where tr.gf > tr.ga),
    count(*) filter (where tr.gf = tr.ga),
    count(*) filter (where tr.gf < tr.ga),
    coalesce(sum(tr.gf), 0),
    coalesce(sum(tr.ga), 0),
    coalesce(sum(case when tr.gf > tr.ga then 3 when tr.gf = tr.ga then 1 else 0 end), 0)
  from entries e
  left join team_rows tr
    on tr.team_id = e.team_id
   and tr.group_id is not distinct from e.group_id
  group by e.group_id, e.team_id;

  perform public.apply_stage_adjustments(p_stage_id);
  perform public.rank_stage_standings(p_stage_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 2 · The re-rank, under the same lock
-- ---------------------------------------------------------------------------
-- Copied from 0012; the lock is the only change. A re-rank on its own (an
-- override set, an adjustment applied) rewrites the same rows a rebuild does.
create or replace function public.rank_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_stage_id::text));

  drop table if exists _vfa_rank;

  create temp table _vfa_rank as
  select standing_id as id, team_id, group_id, total_points, goal_diff, goals_for, h2h_pts
  from public.stage_level_rows(p_stage_id);

  -- D20: an override only means something while its clubs are still exactly
  -- level. Once a result — or an adjustment — separates them, discard it.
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
       and peer.total_points = mine.total_points
       and peer.goal_diff = mine.goal_diff
       and peer.goals_for = mine.goals_for
       and peer.h2h_pts   = mine.h2h_pts
      where mine.team_id = o.team_id
        and mine.group_id is not distinct from o.group_id
    );

  perform set_config('vfa.pruning_overrides', 'off', true);
  perform set_config('vfa.internal_write', 'off', true);

  -- total points → GD → GF → head-to-head → admin decision → club name.
  with ranked as (
    select r.id,
           row_number() over (
             partition by r.group_id
             order by r.total_points desc,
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

-- ---------------------------------------------------------------------------
-- 3 · An adjustment on a club with no row
-- ---------------------------------------------------------------------------
-- Copied from 0012. Applying an adjustment used to update the club's row and
-- re-rank, which did nothing when the club had no row yet (no match changed
-- since the stage began). It now rebuilds the stage, which seeds the row and
-- applies every adjustment on the way. Adjustments are rare; the rebuild is
-- the same one a result triggers.
create or replace function public.trg_adjustment_recompute()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_stage_id uuid;
begin
  v_stage_id := case when tg_op = 'DELETE' then old.stage_id else new.stage_id end;
  perform public.recompute_stage_standings(v_stage_id);
  -- A row moved to another stage leaves the old one stale.
  if tg_op = 'UPDATE' and new.stage_id is distinct from old.stage_id then
    perform public.recompute_stage_standings(old.stage_id);
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4 · Rebuild only when the table can change
-- ---------------------------------------------------------------------------
-- The function is 0002's, unchanged. The trigger now names its columns: the
-- clubs, the score, the status, and where the match sits. tie_id and
-- is_two_legged are the columns the leg-to-tie touch writes (0025) to make
-- the resolve trigger re-derive a tie's aggregate, a score change this
-- trigger would otherwise never see. A Gameweek, a man of the match, a round
-- or a bracket slot does not move a table.
drop trigger if exists matches_recompute_standings on matches;
create trigger matches_recompute_standings
  after insert or delete
     or update of status, home_score, away_score, home_team_id, away_team_id,
                  stage_id, group_id, tie_id, is_two_legged
  on matches
  for each row execute function public.trg_match_recompute_standings();
