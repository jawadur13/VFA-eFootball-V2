import "server-only";

import { must, mustMaybe } from "@/server/public/must";
import { onlyGames } from "@/server/public/only-games";
import { fetchAll } from "@/server/public/paged";
import { fixtureWindow } from "@/server/public/fixture-window";
import { getCurrentGameweek, listGameweeks } from "@/server/public/gameweeks";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";
import { compareMatches } from "@/lib/match-order";
import { aggregateFor, type SettledTie, type TieResult } from "@/lib/tie";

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

type Code = Database["public"]["Enums"]["competition_code"];
type Status = Database["public"]["Enums"]["match_status"];

/**
 * The tie a leg belongs to, already turned round to this leg's point of view.
 *
 * Leg 2 is played the other way about, so the tie's own `home_score` is leg 2's
 * away club's aggregate. `aggregateFor` does the swap by club id; what reaches
 * a component is already the right way up.
 */
export type TieSummary = {
  id: string;
  /** Aggregate, written for this match's home and away clubs in that order. */
  homeScore: number;
  awayScore: number;
  winnerTeamId: string | null;
  winnerName: string | null;
  winnerSlug: string | null;
  /** The supermatch that settled it, when the two legs finished level. */
  deciderMatchId: string | null;
};

export type PublicMatch = {
  id: string;
  status: Status;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeName: string | null;
  awayName: string | null;
  homeSlug: string | null;
  awaySlug: string | null;
  /** The club's abbreviation — what a share card has room for. */
  homeShort: string | null;
  awayShort: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  competitionCode: Code;
  competitionName: string;
  competitionSlug: string;
  /** Which season it belongs to — a club page spans several. */
  seasonNumber: number | null;
  seasonName: string | null;
  seasonSlug: string | null;
  stageId: string | null;
  stageName: string | null;
  groupName: string | null;
  roundNumber: number | null;
  roundLabel: string | null;
  gameweekNumber: number | null;
  gameweekLabel: string | null;
  bracketSlot: string | null;
  /** True on a tie — a bracket node, not a game. See `@/lib/tie`. */
  isTwoLegged: boolean;
  /** Set on a leg, pointing at its tie. Null on every ordinary match. */
  tieId: string | null;
  /** 1 or 2 on a leg. */
  leg: number | null;
  /** The tie this is a leg of, once both legs are in. Null otherwise. */
  tie: TieSummary | null;
  /** On a tie: the supermatch that settled it. Null on everything else. */
  deciderMatchId: string | null;
  /**
   * On a supermatch: the tie it settled.
   *
   * A supermatch is an ordinary match in every other way — its own Gameweek,
   * its own score, counted in both clubs' records. This is the only thing that
   * marks it, and without it Season 8's cup reads as though the semi-final was
   * played three times with no explanation of the third.
   */
  decides: SettledTie | null;
  penalties: boolean;
  homePens: number | null;
  awayPens: number | null;
  /** When the row was written — the last resort for ordering, see compareMatches. */
  createdAt: string;
};

const MATCH_SELECT = `
  id, status, home_score, away_score, penalties, home_pens, away_pens,
  is_two_legged, bracket_slot, winner_team_id, home_team_id, away_team_id,
  stage_id, group_id, round_id, gameweek_id, created_at, tie_id, leg,
  decider_match_id,
  tie:tie_id(
    id, status, home_team_id, away_team_id, home_score, away_score,
    winner_team_id, decider_match_id, winner:winner_team_id(name, slug)
  ),
  decides:matches!decider_match_id(
    id, home_score, away_score, rounds(label),
    home:home_team_id(name), away:away_team_id(name),
    winner:winner_team_id(name, slug)
  ),
  competitions!inner(code, name, slug, season_id, seasons!inner(number, name, slug)),
  gameweeks(number, name),
  rounds(number, label),
  stages(name),
  groups(name),
  home:home_team_id(name, short_name, slug, logo_url),
  away:away_team_id(name, short_name, slug, logo_url)
`;

type RawMatch = {
  id: string;
  status: Status;
  home_score: number | null;
  away_score: number | null;
  penalties: boolean;
  home_pens: number | null;
  away_pens: number | null;
  is_two_legged: boolean;
  bracket_slot: string | null;
  winner_team_id: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  stage_id: string | null;
  group_id: string | null;
  round_id: string | null;
  gameweek_id: string | null;
  created_at: string;
  tie_id: string | null;
  leg: number | null;
  decider_match_id: string | null;
  tie: {
    id: string;
    status: string;
    home_team_id: string | null;
    away_team_id: string | null;
    home_score: number | null;
    away_score: number | null;
    winner_team_id: string | null;
    decider_match_id: string | null;
    winner: { name: string; slug: string } | null;
  } | null;
  /*
    An array because PostgREST reads the reverse of `decider_match_id` as
    one-to-many; a unique index on the column means it holds at most one.
  */
  decides: {
    id: string;
    home_score: number | null;
    away_score: number | null;
    rounds: { label: string | null } | null;
    home: { name: string } | null;
    away: { name: string } | null;
    winner: { name: string; slug: string } | null;
  }[];
  competitions: {
    code: Code;
    name: string;
    slug: string;
    season_id: string;
    seasons: { number: number; name: string; slug: string } | null;
  } | null;
  gameweeks: { number: number; name: string | null } | null;
  rounds: { number: number; label: string | null } | null;
  stages: { name: string } | null;
  groups: { name: string } | null;
  home: {
    name: string;
    short_name: string;
    slug: string;
    logo_url: string | null;
  } | null;
  away: {
    name: string;
    short_name: string;
    slug: string;
    logo_url: string | null;
  } | null;
};

/** Display order of the four competitions (D28). */

function toPublicMatch(m: RawMatch): PublicMatch {
  const roundLabel = m.rounds ? (m.rounds.label ?? `Round ${m.rounds.number}`) : null;
  const tie = toTieSummary(m);

  return {
    id: m.id,
    status: m.status,
    createdAt: m.created_at,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
    homeName: m.home?.name ?? null,
    awayName: m.away?.name ?? null,
    homeSlug: m.home?.slug ?? null,
    awaySlug: m.away?.slug ?? null,
    homeShort: m.home?.short_name ?? null,
    awayShort: m.away?.short_name ?? null,
    homeLogo: m.home?.logo_url ?? null,
    awayLogo: m.away?.logo_url ?? null,
    homeScore: m.home_score,
    awayScore: m.away_score,
    winnerTeamId: m.winner_team_id,
    competitionCode: m.competitions?.code ?? "VPL",
    competitionName: m.competitions?.name ?? "",
    competitionSlug: m.competitions?.slug ?? "",
    seasonNumber: m.competitions?.seasons?.number ?? null,
    seasonName: m.competitions?.seasons?.name ?? null,
    seasonSlug: m.competitions?.seasons?.slug ?? null,
    stageId: m.stage_id,
    stageName: m.stages?.name ?? null,
    groupName: m.groups?.name ?? null,
    roundNumber: m.rounds?.number ?? null,
    roundLabel,
    gameweekNumber: m.gameweeks?.number ?? null,
    gameweekLabel: m.gameweeks
      ? m.gameweeks.name
        ? `GW${m.gameweeks.number} · ${m.gameweeks.name}`
        : `Gameweek ${m.gameweeks.number}`
      : null,
    bracketSlot: m.bracket_slot,
    isTwoLegged: m.is_two_legged,
    tieId: m.tie_id,
    leg: m.leg,
    tie,
    deciderMatchId: m.decider_match_id,
    decides: toSettledTie(m),
    penalties: m.penalties,
    homePens: m.home_pens,
    awayPens: m.away_pens,
  };
}

/** The embedded tie, turned round to this leg and reduced to what is shown. */
function toTieSummary(m: RawMatch): TieSummary | null {
  if (!m.tie) return null;

  const tie: TieResult = {
    id: m.tie.id,
    status: m.tie.status,
    homeTeamId: m.tie.home_team_id,
    awayTeamId: m.tie.away_team_id,
    homeScore: m.tie.home_score,
    awayScore: m.tie.away_score,
    winnerTeamId: m.tie.winner_team_id,
  };

  const aggregate = aggregateFor(
    { tieId: m.tie_id, homeTeamId: m.home_team_id, awayTeamId: m.away_team_id },
    tie,
  );
  if (!aggregate) return null;

  return {
    id: tie.id,
    homeScore: aggregate.home,
    awayScore: aggregate.away,
    winnerTeamId: aggregate.winnerTeamId,
    winnerName: m.tie.winner?.name ?? null,
    winnerSlug: m.tie.winner?.slug ?? null,
    deciderMatchId: m.tie.decider_match_id,
  };
}

/** The tie this match settled, if a tie points at it as its supermatch. */
function toSettledTie(m: RawMatch): SettledTie | null {
  const settled = m.decides?.[0];
  if (!settled) return null;

  return {
    id: settled.id,
    roundLabel: settled.rounds?.label ?? null,
    homeName: settled.home?.name ?? null,
    awayName: settled.away?.name ?? null,
    homeScore: settled.home_score,
    awayScore: settled.away_score,
    winnerName: settled.winner?.name ?? null,
    winnerSlug: settled.winner?.slug ?? null,
  };
}

function mapRows(data: unknown): PublicMatch[] {
  return ((data ?? []) as RawMatch[]).map(toPublicMatch).sort(compareMatches);
}

/*
  The SQL order is only a stable key for paging (created_at is not unique, id
  breaks the tie). Display order is still `compareMatches`.
*/
function matchQuery() {
  return publicClient()
    .from("matches")
    .select(MATCH_SELECT)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
}

/**
 * The listings' filter: games only, no bracket nodes.
 *
 * Applied in the query rather than after it, so that a `limit` counts games.
 */
function gameQuery() {
  return onlyGames(matchQuery());
}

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
  cacheLife("minutes");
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
 */
export async function getFixtures(seasonId: string, limit?: number, offset = 0) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const base = () =>
    gameQuery()
      .eq("competitions.season_id", seasonId)
      .in("status", ["scheduled", "live", "postponed"])
      .not("gameweek_id", "is", null)
      .not("home_team_id", "is", null)
      .not("away_team_id", "is", null);

  // A limited list is every gameweek up to the next one, filtered in SQL: a
  // LIMIT before the sort would keep arbitrary rows, not the earliest ones.
  // The sort is applied after fetching (compareMatches), then sliced.
  if (limit) {
    const current = await getCurrentGameweek(seasonId);
    const window = fixtureWindow(await listGameweeks(seasonId), current?.id ?? null);
    if (window) {
      const inWindow = mapRows(must(await base().in("gameweek_id", window)));
      if (inWindow.length >= offset + limit) return inWindow.slice(offset, offset + limit);
      // Too few left in those two rounds to fill the list: read the season.
    }
  }

  const rows = mapRows(await fetchAll((from, to) => base().range(from, to)));
  return limit ? rows.slice(offset, offset + limit) : rows;
}

/** Played matches. Always visible, assigned to a Gameweek or not (D36). */
export async function getResults(seasonId: string, limit?: number, offset = 0) {
  "use cache";
  cacheLife("minutes");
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
  cacheLife("minutes");
  cacheTag(TAG.matches);
  // Not `gameQuery`: the hub draws the bracket, which is made of ties. The
  // view splits them — `games()` for the fixture and result tabs.
  const data = must(await matchQuery().eq("competition_id", competitionId));
  return mapRows(data);
}

/** A club's season: fixtures and results, both directions. */
export async function getTeamMatches(teamId: string, seasonId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const data = must(await gameQuery()
    .eq("competitions.season_id", seasonId)
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`));
  return mapRows(data);
}

/** Matches assigned to Gameweeks, for the public schedule. */
export async function getGameweekMatches(seasonId: string) {
  "use cache";
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
