import "server-only";

import { must, mustMaybe } from "@/server/public/must";
import { fetchAll } from "@/server/public/paged";
import { fixtureWindow } from "@/server/public/fixture-window";
import { getCurrentGameweek, listGameweeks } from "@/server/public/gameweeks";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import { compareMatches } from "@/lib/match-order";

export { compareMatches } from "@/lib/match-order";

/**
 * Every match read on the public site goes through this module, so the shape is
 * defined once. The old code had six different `MATCH_SELECT` strings and four
 * of them silently dropped the round label (audit defect B8).
 *
 * Since 0025 it also decides what a *list of football* is. A two-legged tie has
 * a `matches` row of its own, holding the aggregate, but nobody played it — its
 * two legs are the games. So every reader that answers "what was played" applies
 * `onlyGames`, and the two that feed a bracket
 * (`getCompetitionMatches`, `getMatch`) deliberately do not. See `@/lib/tie`.
 */

import { gameQuery, mapRows, matchQuery, toPublicMatch, type PublicMatch, type RawMatch } from "@/server/public/match-shape";

export type { PublicMatch, TieSummary } from "@/server/public/match-shape";

/**
 * The two legs of a tie, in order.
 *
 * Only a tie's own page asks for this. Every other page reaches a leg the
 * other way round — as a match in a list, with its tie embedded — so this is
 * not folded into `MATCH_SELECT`, where a one-to-many embed would be carried
 * by every fixture list on the site to serve one page.
 */
export async function getTieLegs(tieId: string): Promise<PublicMatch[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);

  const data = must(await matchQuery().eq("tie_id", tieId));
  return ((data ?? []) as RawMatch[])
    .map(toPublicMatch)
    .sort((a, b) => (a.leg ?? 0) - (b.leg ?? 0));
}

/**
 * Upcoming fixtures for a season.
 *
 * D36: a fixture with no Gameweek is not published yet, so it stays hidden.
 * Played matches are never hidden — see getResults.
 *
 * A knockout match whose clubs are still to be decided is a fixture too, and
 * says who can arrive (`@/lib/slot-source`). Only a limited list, the home
 * page's "next matches", leaves it out: those are the matches to play now.
 */
export async function getFixtures(seasonId: string, limit?: number, offset = 0) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);
  const base = () =>
    gameQuery()
      .eq("competitions.season_id", seasonId)
      .in("status", ["scheduled", "live", "postponed"])
      .not("gameweek_id", "is", null);
  const decided = () =>
    base().not("home_team_id", "is", null).not("away_team_id", "is", null);

  // A limited list is every gameweek up to the next one, filtered in SQL: a
  // LIMIT before the sort would keep arbitrary rows, not the earliest ones.
  // The sort is applied after fetching (compareMatches), then sliced.
  if (limit) {
    const current = await getCurrentGameweek(seasonId);
    const window = fixtureWindow(await listGameweeks(seasonId), current?.id ?? null);
    if (window) {
      const inWindow = mapRows(must(await decided().in("gameweek_id", window)));
      if (inWindow.length >= offset + limit) return inWindow.slice(offset, offset + limit);
      // Too few left in those two rounds to fill the list: read the season.
    }
  }

  const query = limit ? decided : base;
  const rows = mapRows(await fetchAll((from, to) => query().range(from, to)));
  return limit ? rows.slice(offset, offset + limit) : rows;
}

/** Played matches. Always visible, assigned to a Gameweek or not (D36). */
export async function getResults(seasonId: string, limit?: number, offset = 0) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);
  const data = await fetchAll((from, to) =>
    gameQuery()
      .eq("competitions.season_id", seasonId)
      .eq("status", "played")
      .range(from, to),
  );
  // Most recent first: newest Gameweek at the top.
  const rows = mapRows(data).reverse();
  return limit ? rows.slice(offset, offset + limit) : rows;
}

/** Everything in one competition — the hub needs fixtures, results and bracket. */
export async function getCompetitionMatches(competitionId: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);
  // Not `gameQuery`: the hub draws the bracket, which is made of ties. The
  // view splits them — `games()` for the fixture and result tabs.
  const data = must(await matchQuery().eq("competition_id", competitionId));
  return mapRows(data);
}

/** A club's season: fixtures and results, both directions. */
export async function getTeamMatches(teamId: string, seasonId: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);
  const data = must(await gameQuery()
    .eq("competitions.season_id", seasonId)
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`));
  return mapRows(data);
}

/** Matches assigned to Gameweeks, for the public schedule. */
export async function getGameweekMatches(seasonId: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);
  const data = await fetchAll((from, to) =>
    gameQuery()
      .eq("competitions.season_id", seasonId)
      .not("gameweek_id", "is", null)
      .range(from, to),
  );
  return mapRows(data);
}

/**
 * One Gameweek's matches — the whole round, played and unplayed together.
 *
 * `getGameweekMatches` fetches every match in the season that has a Gameweek,
 * which is what a calendar needs and far more than a single round does.
 */
export async function getMatchesInGameweek(gameweekId: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);
  const data = must(await gameQuery().eq("gameweek_id", gameweekId));
  return mapRows(data);
}

export type MatchScorer = {
  playerId: string;
  playerName: string;
  teamId: string;
  goals: number;
  assists: number;
};

/**
 * One match, whole — with its legs and who scored in it.
 *
 * Everything a match page shows was already recorded and had nowhere to be
 * read from: a match had no page, so nothing ever asked for one by id.
 */
export async function getMatch(id: string): Promise<PublicMatch | null> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);

  // A tie has a page of its own — the aggregate, and both legs under it — so
  // this reads any match, leg or tie alike.
  const data = mustMaybe(await matchQuery().eq("id", id).maybeSingle());
  if (!data) return null;

  const [match] = mapRows([data]);
  return match ?? null;
}

export type MatchAward = {
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName: string | null;
  teamSlug: string | null;
};

/**
 * Man of the match.
 *
 * Read on its own rather than through the shared match select: it is a fact
 * one page needs, and putting it in `MATCH_SELECT` would add a join to every
 * fixture list on the site to serve a detail page. Seasons 01–07 have none —
 * the old database never recorded them — so this is null far more often than
 * not, and a page must read that as "not recorded" rather than as an error.
 */
export async function getMatchAward(matchId: string): Promise<MatchAward | null> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches, TAG.players);

  const data = mustMaybe(await publicClient()
    .from("matches")
    .select("players:motm_player_id(id, name, team_id, teams(name, slug))")
    .eq("id", matchId)
    .maybeSingle());

  const player = data?.players;
  if (!player) return null;

  return {
    playerId: player.id,
    playerName: player.name,
    teamId: player.team_id,
    teamName: player.teams?.name ?? null,
    teamSlug: player.teams?.slug ?? null,
  };
}

/**
 * Who scored and who assisted, by club.
 *
 * `player_match_stats` records a row per player who did something, so a
 * scoreline of 3–1 has at most four rows and often fewer — two goals from one
 * player is one row with `goals: 2`, which is why the page counts rather than
 * lists.
 */
export async function getMatchScorers(matchId: string): Promise<MatchScorer[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches, TAG.stats);

  const data = must(await publicClient()
    .from("player_match_stats")
    .select("player_id, team_id, goals, assists, players(name)")
    .eq("match_id", matchId));

  return (
    (data ?? [])
      .map((row) => ({
        playerId: row.player_id,
        playerName: row.players?.name ?? "Unknown player",
        teamId: row.team_id,
        goals: row.goals,
        assists: row.assists,
      }))
      // Scorers first, then by how much they did — the top line of a match
      // report is who scored, not who is alphabetically first.
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
  );
}

/**
 * Every meeting between two clubs, newest season first.
 *
 * Both orders of the fixture in one filter — `and()` nested inside `or()` is
 * how PostgREST expresses "this pair, either way round", and the alternative
 * of fetching one club's whole history to keep two dozen rows would be a
 * hundred times the payload on a page that only asks about one rivalry.
 */
export async function getMeetings(teamA: string, teamB: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);

  const data = must(await gameQuery()
    .eq("status", "played")
    .or(
      `and(home_team_id.eq.${teamA},away_team_id.eq.${teamB}),` +
        `and(home_team_id.eq.${teamB},away_team_id.eq.${teamA})`,
    ));

  return mapRows(data).sort((a, b) => {
    const season = (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0);
    return season !== 0 ? season : compareMatches(b, a);
  });
}

/**
 * Every match a club has ever played, newest season first.
 *
 * `getTeamMatches` is scoped to one season, which is right for "what is this
 * club doing now" and wrong for a club page: a club that played Seasons 4 to 6
 * and not the current one showed a trophy cabinet above two empty tabs.
 */
export async function getTeamMatchesAllTime(teamId: string) {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);

  const data = await fetchAll((from, to) =>
    gameQuery()
      .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)
      .range(from, to),
  );

  const rows = mapRows(data);

  // mapRows orders within a season; across seasons the newest comes first,
  // which is the opposite of how a single season reads.
  return rows.sort((a, b) => {
    const season = (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0);
    return season !== 0 ? season : compareMatches(a, b);
  });
}

/**
 * Every played match in VFA history, newest season first.
 *
 * The results page was scoped to the current season, which left 603 imported
 * matches unreachable from the one page whose job is finding a result. This is
 * the "All seasons" option behind that filter.
 */
export async function getAllResults() {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.matches);

  const data = await fetchAll((from, to) =>
    gameQuery().eq("status", "played").range(from, to),
  );

  return mapRows(data).sort((a, b) => {
    const season = (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0);
    // Within a season the newest first, matching the single-season page.
    return season !== 0 ? season : compareMatches(b, a);
  });
}
