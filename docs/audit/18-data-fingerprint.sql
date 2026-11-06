-- Data fingerprint: proves existing rows are unchanged by migrations 0032-0048.
-- READ-ONLY (only SELECTs). Run it in the Supabase SQL editor BEFORE applying the
-- migrations and save the result, then run it again AFTER with the SAME cutoff.
-- Every line must be identical: table_name, row_count and fingerprint.
--
-- How it works:
--   * Only the columns that existed before migration 0032 are hashed, so the new
--     empty columns added by later migrations do not affect the result.
--   * Rows are sorted by their own text, so row order does not matter.
--   * Tables with created_at only count rows created at or before the cutoff, so
--     new chat messages from visitors during the window are not a "change".
--     Do not edit league data (results, squads, news) between the two runs.
--   * schema_migrations is left out on purpose: it gains 17 rows by design.
--     The media bucket's allowed file types (storage.buckets) also change by design.
--
-- STEP 1: set the cutoff to the current time once, and keep the SAME value for both runs.
with cutoff as (select timestamptz '2026-11-07 12:00:00+06' as ts)
  select 'admin_capabilities' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("profile_id", "capability", "granted_by", "granted_at")::text as r from public.admin_capabilities) s
  union all
  select 'audit_log' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "actor_id", "actor_name", "action", "entity", "entity_id", "before", "after", "created_at")::text as r from public.audit_log where created_at <= (select ts from cutoff)) s
  union all
  select 'chat_messages' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "session_id", "question", "answer", "outcome", "refusal_reason", "ip", "user_agent", "language", "tokens_in", "tokens_out", "latency_ms", "model", "cached", "created_at")::text as r from public.chat_messages where created_at <= (select ts from cutoff)) s
  union all
  select 'competition_teams' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "competition_id", "team_id", "seed")::text as r from public.competition_teams) s
  union all
  select 'competitions' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "season_id", "code", "name", "slug", "format", "status", "config", "champion_team_id", "created_at")::text as r from public.competitions where created_at <= (select ts from cutoff)) s
  union all
  select 'gameweeks' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "season_id", "number", "name", "start_date", "deadline", "status", "is_current", "created_at")::text as r from public.gameweeks where created_at <= (select ts from cutoff)) s
  union all
  select 'group_teams' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("group_id", "team_id")::text as r from public.group_teams) s
  union all
  select 'groups' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "stage_id", "name", "order")::text as r from public.groups) s
  union all
  select 'managers' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "profile_id", "name", "nickname", "bio", "socials", "photo_url", "status", "created_at")::text as r from public.managers where created_at <= (select ts from cutoff)) s
  union all
  select 'matches' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "competition_id", "stage_id", "group_id", "round_id", "gameweek_id", "bracket_slot", "home_team_id", "away_team_id", "status", "is_two_legged", "home_score", "away_score", "extra_time", "penalties", "home_pens", "away_pens", "winner_team_id", "next_match_id", "next_slot", "created_at", "penalty_winner_team_id", "motm_player_id", "decider_match_id", "tie_id", "leg")::text as r from public.matches where created_at <= (select ts from cutoff)) s
  union all
  select 'news' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "title", "slug", "body", "excerpt", "cover_url", "author_id", "status", "published_at", "created_at")::text as r from public.news where created_at <= (select ts from cutoff)) s
  union all
  select 'player_awards' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "kind", "gameweek_id", "competition_id", "player_id", "team_id", "subject_name", "note", "created_at")::text as r from public.player_awards where created_at <= (select ts from cutoff)) s
  union all
  select 'player_match_stats' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "match_id", "competition_id", "team_id", "player_id", "goals", "assists")::text as r from public.player_match_stats) s
  union all
  select 'players' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "team_id", "name", "position", "jersey_no", "photo_url", "status", "created_at", "disambiguator", "search_key", "captain_rank")::text as r from public.players where created_at <= (select ts from cutoff)) s
  union all
  select 'profiles' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "role", "display_name", "avatar_url", "is_owner", "is_super_admin", "created_at")::text as r from public.profiles where created_at <= (select ts from cutoff)) s
  union all
  select 'roster_memberships' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "season_id", "team_id", "player_id", "name", "position", "jersey_no", "joined_on", "left_on", "joined_gameweek_id", "left_gameweek_id")::text as r from public.roster_memberships) s
  union all
  select 'rounds' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "stage_id", "number", "label")::text as r from public.rounds) s
  union all
  select 'rule_nodes' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "parent_id", "position", "depth", "style", "heading", "body", "created_at", "updated_at")::text as r from public.rule_nodes where created_at <= (select ts from cutoff)) s
  union all
  select 'rule_publications' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "content", "published_at", "published_by")::text as r from public.rule_publications) s
  union all
  select 'season_awards' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "season_id", "competition_id", "kind", "team_id", "player_id", "subject_name", "value")::text as r from public.season_awards) s
  union all
  select 'season_team_snapshots' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("season_id", "team_id", "name", "short_name", "logo_url", "manager_id", "manager_name")::text as r from public.season_team_snapshots) s
  union all
  select 'seasons' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "number", "name", "slug", "status", "started_on", "ended_on", "closed_at", "rulebook_snapshot", "created_at")::text as r from public.seasons where created_at <= (select ts from cutoff)) s
  union all
  select 'stages' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "competition_id", "name", "type", "order", "created_at")::text as r from public.stages where created_at <= (select ts from cutoff)) s
  union all
  select 'standings' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "stage_id", "group_id", "team_id", "played", "won", "drawn", "lost", "goals_for", "goals_against", "goal_diff", "points", "rank", "adjustment", "total_points")::text as r from public.standings) s
  union all
  select 'standings_adjustments' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "stage_id", "group_id", "team_id", "points", "reason", "created_by", "created_at")::text as r from public.standings_adjustments where created_at <= (select ts from cutoff)) s
  union all
  select 'standings_overrides' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "stage_id", "group_id", "team_id", "position", "set_by", "set_at")::text as r from public.standings_overrides) s
  union all
  select 'teams' as table_name, count(*) as row_count,
         md5(coalesce(string_agg(r, E'\n' order by r), '')) as fingerprint
  from (select row("id", "name", "short_name", "slug", "logo_url", "manager_id", "bio", "socials", "founded", "status", "created_at")::text as r from public.teams where created_at <= (select ts from cutoff)) s
order by table_name;
