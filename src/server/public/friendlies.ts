import "server-only";

import { must } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import type { Friendly, FriendlyData, FriendlyStatus, FriendlyStatRow } from "@/lib/friendlies";

type TeamRow = { id: string; name: string; short_name: string | null; slug: string | null; logo_url: string | null } | null;

const club = (t: TeamRow, id: string) => ({
  teamId: id,
  name: t?.name ?? "Unknown club",
  shortName: t?.short_name ?? null,
  slug: t?.slug ?? null,
  logoUrl: t?.logo_url ?? null,
});

/**
 * Every friendly and every credited goal and assist, in one read. Friendlies
 * are few (a handful a week), so the pages derive what they need from this
 * with the helpers in src/lib/friendlies.ts rather than each running a query.
 * Never read by anything official: competitions, tables and records do not
 * import this module.
 */
export async function getFriendlyData(): Promise<FriendlyData> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.friendlies);
  const sb = publicClient();
  const [matches, stats] = await Promise.all([
    sb
      .from("friendly_matches")
      .select(
        `id, season_id, kickoff_at, status, home_team_id, away_team_id, home_score, away_score, note, created_at,
         seasons(name, number),
         home:teams!friendly_matches_home_team_id_fkey(id, name, short_name, slug, logo_url),
         away:teams!friendly_matches_away_team_id_fkey(id, name, short_name, slug, logo_url),
         motm:players!friendly_matches_motm_player_id_fkey(id, name, photo_url, team_id)`,
      )
      .order("created_at"),
    sb.from("friendly_player_stats").select("friendly_id, team_id, player_id, goals, assists, players(name, photo_url)"),
  ]);

  const friendlies: Friendly[] = must(matches).map((m) => {
    const season = m.seasons as { name: string; number: number } | null;
    const motm = m.motm as { id: string; name: string; photo_url: string | null; team_id: string | null } | null;
    return {
      id: m.id,
      seasonId: m.season_id,
      seasonName: season?.name ?? "Season",
      seasonNumber: season?.number ?? 0,
      kickoffAt: m.kickoff_at,
      status: m.status as FriendlyStatus,
      home: club(m.home as TeamRow, m.home_team_id),
      away: club(m.away as TeamRow, m.away_team_id),
      homeScore: m.home_score,
      awayScore: m.away_score,
      motm: motm ? { id: motm.id, name: motm.name, photoUrl: motm.photo_url, teamId: motm.team_id } : null,
      note: m.note,
      createdAt: m.created_at,
    };
  });

  const statRows: FriendlyStatRow[] = must(stats).map((s) => {
    const p = s.players as { name: string; photo_url: string | null } | null;
    return {
      friendlyId: s.friendly_id,
      teamId: s.team_id,
      playerId: s.player_id,
      playerName: p?.name ?? "Player",
      photoUrl: p?.photo_url ?? null,
      goals: s.goals,
      assists: s.assists,
    };
  });

  return { friendlies, stats: statRows };
}
