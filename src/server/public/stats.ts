import "server-only";

import { must } from "@/server/public/must";
import { fetchAll } from "@/server/public/paged";
import { aggregateLeaderboard, type StatRow } from "@/server/public/leaderboard-agg";
import { attachMatchFacts, type MatchFactRow } from "@/server/public/leaderboard-facts";
import { onlyGames } from "@/server/public/only-games";
import { topScorerOf, type ScorerRow, type TopScorer } from "@/lib/club-overview";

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
  teamId: string | null;
  /** Times named man of the match in the same scope as the goals. */
  motm: number;
  /** Played games of the club listed, in the same scope; null when unknown. */
  clubMatches: number | null;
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
  cacheTag(TAG.stats, TAG.matches);
  const supabase = publicClient();
  const { seasonId, competitionId, teamId, metric, limit = 50 } = options;

  /*
    Aggregated from the raw stat rows, paged, rather than read from the
    player_season_stats / player_competition_stats views. The views do not fit:
    the season view has no club columns and cannot take a team filter, and the
    competition view is grouped per club, so one player can be several rows and
    still needs summing here. Paging the raw rows keeps the exact semantics
    (the club filter applies to the club the player played for) and is not
    capped at 1000 rows.
  */
  const rows = await fetchAll<StatRow>((from, to) => {
    let query = supabase
      .from("player_match_stats")
      .select(
        "player_id, team_id, goals, assists, competitions!inner(season_id), players(name), teams(id, name, slug, logo_url), matches(created_at, gameweeks(number))",
      )
      .eq("competitions.season_id", seasonId);
    if (competitionId) query = query.eq("competition_id", competitionId);
    if (teamId) query = query.eq("team_id", teamId);
    return query.order("id", { ascending: true }).range(from, to);
  });

  const ranked = aggregateLeaderboard(rows, metric, limit);
  if (ranked.length === 0) return ranked;

  /*
    Man-of-the-match counts and each club's games, from the played matches of
    the same scope. SELECT only, under the tags this read already carries
    (matches and stats: a result or a stat edit expires both). Games, not
    ties, so a two-legged pairing is not counted as a match of its own.
  */
  const matches = await fetchAll<MatchFactRow>((from, to) => {
    let query = onlyGames(
      supabase
        .from("matches")
        .select("home_team_id, away_team_id, motm_player_id, competitions!inner(season_id)"),
    )
      .eq("status", "played")
      .eq("competitions.season_id", seasonId);
    if (competitionId) query = query.eq("competition_id", competitionId);
    return query.order("id", { ascending: true }).range(from, to);
  });

  return attachMatchFacts(ranked, matches);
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
  const { count, error: countError } = await publicClient()
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("motm_player_id", playerId);
  if (countError) throw new Error(`Supabase read failed: ${countError.message}`);
  return count ?? 0;
}

export async function getPlayerStats(playerId: string, seasonId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.stats, TAG.matches);
  const supabase = publicClient();
  const data = must(await supabase
    .from("player_match_stats")
    .select(
      "goals, assists, competition_id, matches!inner(status), competitions!inner(name, code, slug, season_id)",
    )
    .eq("player_id", playerId)
    // Same rule as getPlayerCareer: only a match that was played counts.
    .eq("matches.status", "played")
    .eq("competitions.season_id", seasonId));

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
  const { count, error: countError } = await supabase
    .from("player_match_stats")
    .select("id, competitions!inner(season_id)", { count: "exact", head: true })
    .eq("competitions.season_id", seasonId);

  if (countError) throw new Error(`Supabase read failed: ${countError.message}`);
  return (count ?? 0) > 0;
}

export type CareerSeason = {
  seasonId: string;
  seasonName: string;
  seasonNumber: number;
  teamId: string | null;
  teamName: string;
  teamSlug: string | null;
  fromGameweek: number | null;
  toGameweek: number | null;
  goals: number;
  assists: number;
};

export type PlayerCareer = {
  seasons: CareerSeason[];
  totals: { goals: number; assists: number };
};

/*
  No appearance count anywhere in here, deliberately.

  Nothing records that a player was in a squad for a match — only that they
  scored or assisted in one. Counting the rows in `player_match_stats` would
  therefore mean "matches they did something in", and a column headed "played"
  showing that would read as an appearance record while being nothing of the
  kind.
*/

/**
 * A player's whole career, season by season and club by club.
 *
 * Two sources, because they answer two different questions.
 * `roster_memberships` says which club they were at and when — including a
 * mid-season move, which is two rows in one season and is exactly what should
 * be shown. `player_match_stats` says what they did, and carries the club on
 * every row, so the goals fall on the right side of a transfer without any
 * rule needing to divide them.
 */
export async function getPlayerCareer(playerId: string): Promise<PlayerCareer> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.stats, TAG.players, TAG.teams, TAG.matches);

  const supabase = publicClient();

  const [spellsRes, statsRes] = await Promise.all([
    supabase
      .from("roster_memberships")
      .select(
        "season_id, team_id, seasons!inner(name, number), teams(name, slug), joined:joined_gameweek_id(number), left:left_gameweek_id(number)",
      )
      .eq("player_id", playerId),
    supabase
      .from("player_match_stats")
      .select(
        "team_id, goals, assists, matches!inner(status), competitions!inner(season_id)",
      )
      .eq("player_id", playerId),
  ]);
  const spells = must(spellsRes);
  const stats = must(statsRes);

  /** Goals and assists per season and club. */
  const performance = new Map<string, { goals: number; assists: number }>();
  for (const row of stats ?? []) {
    if (row.matches?.status !== "played") continue;
    const key = `${row.competitions?.season_id}:${row.team_id}`;
    const current = performance.get(key) ?? { goals: 0, assists: 0 };
    current.goals += row.goals;
    current.assists += row.assists;
    performance.set(key, current);
  }

  const seasons: CareerSeason[] = (spells ?? []).map((spell) => {
    const key = `${spell.season_id}:${spell.team_id}`;
    const did = performance.get(key) ?? { goals: 0, assists: 0 };
    return {
      seasonId: spell.season_id,
      seasonName: spell.seasons?.name ?? "—",
      seasonNumber: spell.seasons?.number ?? 0,
      teamId: spell.team_id,
      teamName: spell.teams?.name ?? "Unknown club",
      teamSlug: spell.teams?.slug ?? null,
      fromGameweek: spell.joined?.number ?? null,
      toGameweek: spell.left?.number ?? null,
      goals: did.goals,
      assists: did.assists,
    };
  });

  seasons.sort(
    (a, b) =>
      b.seasonNumber - a.seasonNumber || (a.fromGameweek ?? 0) - (b.fromGameweek ?? 0),
  );

  /*
    Totalled from the stats rather than from the seasons above, so a match
    played for a club whose membership row was never written still counts.
    The imported seasons are exactly that case.
  */
  const totals = { goals: 0, assists: 0 };
  for (const value of performance.values()) {
    totals.goals += value.goals;
    totals.assists += value.assists;
  }

  return { seasons, totals };
}

/**
 * A club's leading scorer, over every season it has stats for.
 *
 * Counted for the club the goal was scored for (`player_match_stats.team_id`),
 * so a player who moved on keeps the goals they scored here and takes none of
 * the ones they scored elsewhere. Only played matches count, as everywhere else.
 */
export async function getClubTopScorer(teamId: string): Promise<TopScorer | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.stats, TAG.matches, TAG.players);
  const supabase = publicClient();

  const rows = await fetchAll<ScorerRow>((from, to) =>
    supabase
      .from("player_match_stats")
      .select("player_id, goals, assists, matches!inner(status), players(name, photo_url)")
      .eq("team_id", teamId)
      .eq("matches.status", "played")
      .order("id", { ascending: true })
      .range(from, to),
  );

  return topScorerOf(rows);
}
