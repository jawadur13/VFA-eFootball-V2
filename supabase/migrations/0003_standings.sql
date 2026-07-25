-- VFA Platform — Migration 3: standings recompute
-- Standings are DERIVED from played matches, never hand-edited.
-- Recompute the affected league/group stage whenever a match row changes.
-- Knockout stages produce no standings (progression uses winner_team_id).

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
    return; -- no standings for knockout stages
  end if;

  -- Clear existing rows for this stage, then rebuild from played matches.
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
      and m.home_score is not null
      and m.away_score is not null
  ),
  -- one row per team per match, from that team's perspective
  team_rows as (
    select group_id, home_team_id as team_id, home_score as gf, away_score as ga from played_matches
    union all
    select group_id, away_team_id as team_id, away_score as gf, home_score as ga from played_matches
  )
  select
    p_stage_id,
    group_id,
    team_id,
    count(*)                                        as played,
    count(*) filter (where gf > ga)                 as won,
    count(*) filter (where gf = ga)                 as drawn,
    count(*) filter (where gf < ga)                 as lost,
    coalesce(sum(gf), 0)                            as goals_for,
    coalesce(sum(ga), 0)                            as goals_against,
    coalesce(sum(case when gf > ga then 3
                      when gf = ga then 1
                      else 0 end), 0)               as points
  from team_rows
  group by group_id, team_id;

  -- Rank within each group (null group_id = single league table).
  -- Tie-breakers: points → goal_diff → goals_for. (Head-to-head handled at
  -- read time / admin override; documented in docs/03 §4.)
  with ranked as (
    select id,
           row_number() over (
             partition by group_id
             order by points desc, goal_diff desc, goals_for desc
           ) as rnk
    from standings
    where stage_id = p_stage_id
  )
  update standings s
  set rank = ranked.rnk
  from ranked
  where s.id = ranked.id;
end;
$$;

-- Trigger: recompute when a match is inserted/updated/deleted.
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
  -- If a match was moved between stages, refresh the old stage too.
  if tg_op = 'UPDATE' and new.stage_id is distinct from old.stage_id then
    perform public.recompute_stage_standings(old.stage_id);
  end if;
  return new;
end;
$$;

create trigger matches_recompute_standings
  after insert or update or delete on matches
  for each row execute function public.trg_match_recompute_standings();
