-- VFA Platform — 0004 · leaderboard views
--
-- Player stats are goals and assists only (D4). Two grains, no career view:
-- rosters churn too much between seasons for all-time totals to mean anything (D29).
--
-- `security_invoker` so the caller's RLS applies; player_match_stats is public
-- read anyway.

-- Per competition (implicitly per season, since a competition belongs to one).
create or replace view public.player_competition_stats
with (security_invoker = true) as
  select
    ps.player_id,
    ps.competition_id,
    ps.team_id,
    sum(ps.goals)::int              as goals,
    sum(ps.assists)::int            as assists,
    sum(ps.goals + ps.assists)::int as involvement,
    -- Honest name: rows only exist for matches where the player scored or
    -- assisted, so this is NOT an appearance count (audit defect B7).
    count(*)::int                   as scoring_matches
  from player_match_stats ps
  group by ps.player_id, ps.competition_id, ps.team_id;

-- Per season, across all four competitions — powers the combined season list
-- and the season-wide Golden Boot (D49).
create or replace view public.player_season_stats
with (security_invoker = true) as
  select
    c.season_id,
    ps.player_id,
    sum(ps.goals)::int              as goals,
    sum(ps.assists)::int            as assists,
    sum(ps.goals + ps.assists)::int as involvement,
    count(*)::int                   as scoring_matches
  from player_match_stats ps
  join competitions c on c.id = ps.competition_id
  group by c.season_id, ps.player_id;

grant select on public.player_competition_stats to anon, authenticated;
grant select on public.player_season_stats      to anon, authenticated;
