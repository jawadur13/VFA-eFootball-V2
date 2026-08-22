-- VFA Platform — 0008 · surface the teams that are still exactly level
--
-- The admin's manual decision (D19–D21) is the last tiebreak, and it only
-- applies while two teams remain identical on points → GD → GF → head-to-head.
-- The app needs to know which teams those are so it can ask; up to now that
-- knowledge lived only inside rank_stage_standings().
--
-- Rather than restate the head-to-head rule in TypeScript — where it would
-- quietly drift from the one the database ranks by — it is lifted out here and
-- rank_stage_standings() is rebuilt on top of it. One definition, two callers.

create or replace function public.stage_level_rows(p_stage_id uuid)
returns table (
  standing_id uuid,
  team_id     uuid,
  group_id    uuid,
  points      int,
  goal_diff   int,
  goals_for   int,
  h2h_pts     int
)
language sql
stable
security invoker
set search_path = public
as $$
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
         coalesce(h.pts, 0)::int
  from base b
  left join h2h h on h.id = b.id;
$$;

grant execute on function public.stage_level_rows(uuid) to anon, authenticated;

-- Same behaviour as before; the only change is where the numbers come from.
create or replace function public.rank_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  drop table if exists _vfa_rank;

  create temp table _vfa_rank as
  select standing_id as id, team_id, group_id, points, goal_diff, goals_for, h2h_pts
  from public.stage_level_rows(p_stage_id);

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
