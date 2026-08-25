import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";

/**
 * Leaderboards: goals, assists and involvement (goals + assists). That is the
 * whole of player statistics — there is no line-up tracking, so no appearances
 * and no career totals (D4/D29).
 */

export type Metric = "goals" | "assists" | "involvement";

export const METRIC_LABEL: Record<Metric, string> = {
  goals: "Goals",
  assists: "Assists",
  involvement: "Involvement",
};

export function parseMetric(value: string | undefined): Metric {
  return value === "assists" || value === "involvement" ? value : "goals";
}

export type LeaderboardRow = {
  playerId: string;
  playerName: string;
  teamName: string;
  teamSlug: string | null;
  teamLogo: string | null;
  goals: number;
  assists: number;
  involvement: number;
};

/**
 * One leaderboard.
 *
 * `competitionId` narrows to a single competition; without it the whole season
 * is aggregated. `teamId` filters to one club.
 */
export async function getLeaderboard(options: {
  seasonId: string;
  competitionId?: string | null;
  teamId?: string | null;
  metric: Metric;
  limit?: number;
}): Promise<LeaderboardRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.stats);
  const supabase = publicClient();
  const { seasonId, competitionId, teamId, metric, limit = 50 } = options;

  // Aggregate from the raw stat rows so a team filter can apply to the club the
  // player actually played for, not the club they are at now.
  let query = supabase
    .from("player_match_stats")
    .select(
      "player_id, team_id, goals, assists, competitions!inner(season_id), players(name), teams(name, slug, logo_url)",
    )
    .eq("competitions.season_id", seasonId);

  if (competitionId) query = query.eq("competition_id", competitionId);
  if (teamId) query = query.eq("team_id", teamId);

  const { data } = await query;

  const totals = new Map<string, LeaderboardRow>();
  for (const row of data ?? []) {
    const existing = totals.get(row.player_id);
    if (existing) {
      existing.goals += row.goals;
      existing.assists += row.assists;
      existing.involvement += row.goals + row.assists;
      continue;
    }
    totals.set(row.player_id, {
      playerId: row.player_id,
      playerName: row.players?.name ?? "—",
      teamName: row.teams?.name ?? "—",
      teamSlug: row.teams?.slug ?? null,
      teamLogo: row.teams?.logo_url ?? null,
      goals: row.goals,
      assists: row.assists,
      involvement: row.goals + row.assists,
    });
  }

  return [...totals.values()]
    .filter((r) => r[metric] > 0)
    .sort((a, b) => b[metric] - a[metric] || a.playerName.localeCompare(b.playerName))
    .slice(0, limit);
}

/** A player's season totals, broken down per competition. */
/**
 * How many times a player has been man of the match, ever.
 *
 * All-time rather than this season, because the point of counting them is the
 * total — one award is a good night, six is a career. The page labels it, so
 * the figure does not read as a season number beside three that are.
 */
export async function getPlayerMotmCount(playerId: string): Promise<number> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches, TAG.players);
  const { count } = await publicClient()
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("motm_player_id", playerId);
  return count ?? 0;
}

export async function getPlayerStats(playerId: string, seasonId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.stats);
  const supabase = publicClient();
  const { data } = await supabase
    .from("player_match_stats")
    .select(
      "goals, assists, competition_id, competitions!inner(name, code, slug, season_id)",
    )
    .eq("player_id", playerId)
    .eq("competitions.season_id", seasonId);

  const perCompetition = new Map<
    string,
    { name: string; slug: string; goals: number; assists: number }
  >();
  let goals = 0;
  let assists = 0;

  for (const row of data ?? []) {
    goals += row.goals;
    assists += row.assists;
    const key = row.competition_id;
    const entry = perCompetition.get(key) ?? {
      name: row.competitions?.name ?? "—",
      slug: row.competitions?.slug ?? "",
      goals: 0,
      assists: 0,
    };
    entry.goals += row.goals;
    entry.assists += row.assists;
    perCompetition.set(key, entry);
  }

  return {
    goals,
    assists,
    involvement: goals + assists,
    perCompetition: [...perCompetition.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
  };
}

/**
 * Did anyone record goals and assists for this season at all?
 *
 * "Nobody has scored yet" and "nobody wrote down who scored" look identical
 * on a leaderboard — both are an empty list — and for an archived season the
 * second is the true one and the first is a lie. Older VFA seasons were run
 * before player stats were kept, so their Stats page has to say so rather
 * than imply the season had no goals in it.
 */
export async function seasonHasPlayerStats(seasonId: string): Promise<boolean> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG.stats);

  const supabase = publicClient();
  const { count } = await supabase
    .from("player_match_stats")
    .select("id, competitions!inner(season_id)", { count: "exact", head: true })
    .eq("competitions.season_id", seasonId);

  return (count ?? 0) > 0;
}
