import "server-only";

import { onlyGames } from "@/server/public/only-games";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";
import { compareMatches } from "@/lib/match-order";
import { slotSources, type Feeder, type SlotSource } from "@/lib/slot-source";
import { aggregateFor, type SettledTie, type TieResult } from "@/lib/tie";
import { gameweekText } from "@/lib/gameweek-text";

// Moved to `@/lib/gameweek-text` (pure, usable outside the server); re-exported here.
export { gameweekText };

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
  /** While a knockout side is undecided: the earlier match its club comes from. Null once it is known. */
  homeFrom: SlotSource | null;
  awayFrom: SlotSource | null;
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
  /** The Gameweek's first day: matches have no kickoff time (D1), so this is the date the page can show. */
  gameweekDate: string | null;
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

/** The matches whose winners fill an undecided side of this one (`@/lib/slot-source`). */
const FEEDERS =
  "feeders:matches!next_match_id(bracket_slot, next_slot, home:home_team_id(name), away:away_team_id(name))";

export const MATCH_SELECT = `
  id, status, home_score, away_score, penalties, home_pens, away_pens,
  is_two_legged, bracket_slot, winner_team_id, home_team_id, away_team_id,
  stage_id, group_id, round_id, gameweek_id, created_at, tie_id, leg,
  decider_match_id,
  tie:tie_id(
    id, status, home_team_id, away_team_id, home_score, away_score,
    winner_team_id, decider_match_id, winner:winner_team_id(name, slug),
    ${FEEDERS}
  ),
  ${FEEDERS},
  decides:matches!decider_match_id(
    id, home_score, away_score, rounds(label),
    home:home_team_id(name), away:away_team_id(name),
    winner:winner_team_id(name, slug)
  ),
  competitions!inner(code, name, slug, season_id, seasons!inner(number, name, slug)),
  gameweeks(number, name, start_date),
  rounds(number, label),
  stages(name),
  groups(name),
  home:home_team_id(name, short_name, slug, logo_url),
  away:away_team_id(name, short_name, slug, logo_url)
`;

export type RawMatch = {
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
    /** Winners advance to the tie, so a leg reads its feeders here. */
    feeders: Feeder[];
  } | null;
  feeders: Feeder[];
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
  gameweeks: { number: number; name: string | null; start_date: string | null } | null;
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

export function toPublicMatch(m: RawMatch): PublicMatch {
  const roundLabel = m.rounds ? (m.rounds.label ?? `Round ${m.rounds.number}`) : null;
  const tie = toTieSummary(m);
  const from = slotSources({ feeders: m.tie?.feeders ?? m.feeders, leg: m.leg, roundLabel });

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
    homeFrom: m.home ? null : from.home,
    awayFrom: m.away ? null : from.away,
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
    gameweekDate: m.gameweeks?.start_date ?? null,
    gameweekLabel: m.gameweeks ? gameweekText(m.gameweeks.number, m.gameweeks.name) : null,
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

export function mapRows(data: unknown): PublicMatch[] {
  return ((data ?? []) as RawMatch[]).map(toPublicMatch).sort(compareMatches);
}

/*
  The SQL order is only a stable key for paging (created_at is not unique, id
  breaks the tie). Display order is still `compareMatches`.
*/
export function matchQuery() {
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
export function gameQuery() {
  return onlyGames(matchQuery());
}
