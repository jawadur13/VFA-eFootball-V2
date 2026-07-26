-- VFA Platform — Migration 6: season reset
-- Admin-only RPC that clears the ending season's competition data in one
-- transaction, FK-safe. Teams, players, managers, profiles, and news PERSIST
-- (they carry across seasons). Standings/leaderboards are derived, so clearing
-- matches + standings is enough to zero them out.
--
-- What is cleared:
--   matches (→ cascades match_legs, player_match_stats), standings, rounds,
--   groups (→ cascades group_teams), stages, competition_teams,
--   competition_weeks; competitions are reset to 'draft' with champion cleared.
--
-- What is kept: teams, players, managers, profiles, news.

create or replace function public.reset_season()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only admins may reset the season.
  if not public.is_admin() then
    raise exception 'Only admins may reset the season';
  end if;

  -- Order matters where ON DELETE is RESTRICT / self-referential.
  -- matches self-reference next_match_id (ON DELETE SET NULL), so a plain
  -- delete is safe; cascades handle legs + player_match_stats.
  delete from matches;
  delete from standings;
  delete from rounds;
  delete from group_teams;
  delete from groups;
  delete from stages;
  delete from competition_teams;
  delete from competition_weeks;

  -- Return every competition to a fresh, unconfigured state.
  update competitions
    set status           = 'draft',
        champion_team_id = null;
end;
$$;

comment on function public.reset_season() is
  'Admin-only: clears all competition/season data (matches, standings, stages, '
  'groups, weeks, participants) and resets competitions to draft. Teams, '
  'players, managers, and news persist.';

-- Expose to authenticated callers; the function body enforces admin-only.
revoke all on function public.reset_season() from public, anon;
grant execute on function public.reset_season() to authenticated;
