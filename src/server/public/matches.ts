import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

/**
 * Every match read on the public site goes through this module, so the shape is
 * defined once. The old code had six different `MATCH_SELECT` strings and four
 * of them silently dropped the round label (audit defect B8).
 */

type Code = Database["public"]["Enums"]["competition_code"];
type Status = Database["public"]["Enums"]["match_status"];

export type MatchLeg = {
  leg: number;
  homeScore: number | null;
  awayScore: number | null;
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
  homeLogo: string | null;
  awayLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  competitionCode: Code;
  competitionName: string;
  competitionSlug: string;
  stageId: string | null;
  stageName: string | null;
  groupName: string | null;
  roundNumber: number | null;
  roundLabel: string | null;
  gameweekNumber: number | null;
  gameweekLabel: string | null;
  bracketSlot: string | null;
  isTwoLegged: boolean;
  penalties: boolean;
  homePens: number | null;
  awayPens: number | null;
  legs: MatchLeg[];
};

const MATCH_SELECT = `
  id, status, home_score, away_score, penalties, home_pens, away_pens,
  is_two_legged, bracket_slot, winner_team_id, home_team_id, away_team_id,
  stage_id, group_id, round_id, gameweek_id, created_at,
  competitions!inner(code, name, slug, season_id),
  gameweeks(number, name),
  rounds(number, label),
  stages(name),
  groups(name),
  home:home_team_id(name, slug, logo_url),
  away:away_team_id(name, slug, logo_url)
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
  competitions: { code: Code; name: string; slug: string; season_id: string } | null;
  gameweeks: { number: number; name: string | null } | null;
  rounds: { number: number; label: string | null } | null;
  stages: { name: string } | null;
  groups: { name: string } | null;
  home: { name: string; slug: string; logo_url: string | null } | null;
  away: { name: string; slug: string; logo_url: string | null } | null;
};

/** Display order of the four competitions (D28). */
const COMPETITION_ORDER: Record<Code, number> = { VPL: 1, VCL: 2, VCC: 3, VSS: 4 };

function toPublicMatch(m: RawMatch): PublicMatch {
  const roundLabel = m.rounds
    ? (m.rounds.label ?? `Round ${m.rounds.number}`)
    : null;

  return {
    id: m.id,
    status: m.status,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
    homeName: m.home?.name ?? null,
    awayName: m.away?.name ?? null,
    homeSlug: m.home?.slug ?? null,
    awaySlug: m.away?.slug ?? null,
    homeLogo: m.home?.logo_url ?? null,
    awayLogo: m.away?.logo_url ?? null,
    homeScore: m.home_score,
    awayScore: m.away_score,
    winnerTeamId: m.winner_team_id,
    competitionCode: m.competitions?.code ?? "VPL",
    competitionName: m.competitions?.name ?? "",
    competitionSlug: m.competitions?.slug ?? "",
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
    penalties: m.penalties,
    homePens: m.home_pens,
    awayPens: m.away_pens,
    legs: [],
  };
}

/**
 * D28: Gameweek → competition → round → home team name. There are no kickoff
 * times (D1), so this replaces "order by date" everywhere.
 */
export function compareMatches(a: PublicMatch, b: PublicMatch): number {
  const gw = (a.gameweekNumber ?? Infinity) - (b.gameweekNumber ?? Infinity);
  if (gw !== 0) return gw;

  const comp =
    COMPETITION_ORDER[a.competitionCode] - COMPETITION_ORDER[b.competitionCode];
  if (comp !== 0) return comp;

  const round = (a.roundNumber ?? Infinity) - (b.roundNumber ?? Infinity);
  if (round !== 0) return round;

  return (a.homeName ?? "").localeCompare(b.homeName ?? "");
}

function mapRows(data: unknown): PublicMatch[] {
  return ((data ?? []) as RawMatch[]).map(toPublicMatch).sort(compareMatches);
}

function matchQuery() {
  return publicClient().from("matches").select(MATCH_SELECT);
}

/** Attach legs to two-legged ties so the aggregate can be shown broken down. */
export async function withLegs(matches: PublicMatch[]): Promise<PublicMatch[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const twoLegged = matches.filter((m) => m.isTwoLegged);
  if (twoLegged.length === 0) return matches;

  const { data } = await publicClient()
    .from("match_legs")
    .select("match_id, leg, home_score, away_score")
    .in("match_id", twoLegged.map((m) => m.id))
    .order("leg");

  const byMatch = new Map<string, MatchLeg[]>();
  for (const row of data ?? []) {
    const list = byMatch.get(row.match_id) ?? [];
    list.push({ leg: row.leg, homeScore: row.home_score, awayScore: row.away_score });
    byMatch.set(row.match_id, list);
  }

  return matches.map((m) =>
    m.isTwoLegged ? { ...m, legs: byMatch.get(m.id) ?? [] } : m,
  );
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
  let query = matchQuery()
    .eq("competitions.season_id", seasonId)
    .in("status", ["scheduled", "live", "postponed"])
    .not("gameweek_id", "is", null)
    .not("home_team_id", "is", null)
    .not("away_team_id", "is", null);
  // The sort is applied after fetching (compareMatches), so a page is a slice
  // of the ordered whole rather than a database range.
  if (limit && offset === 0) query = query.limit(limit);
  const { data } = await query;
  const rows = mapRows(data);
  return limit ? rows.slice(offset, offset + limit) : rows;
}

/** Played matches. Always visible, assigned to a Gameweek or not (D36). */
export async function getResults(seasonId: string, limit?: number, offset = 0) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const { data } = await matchQuery()
    .eq("competitions.season_id", seasonId)
    .eq("status", "played");
  // Most recent first: newest Gameweek at the top.
  const rows = mapRows(data).reverse();
  return limit ? rows.slice(offset, offset + limit) : rows;
}

/** Everything in one competition — the hub needs fixtures, results and bracket. */
export async function getCompetitionMatches(competitionId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const { data } = await matchQuery().eq("competition_id", competitionId);
  return withLegs(mapRows(data));
}

/** A club's season: fixtures and results, both directions. */
export async function getTeamMatches(teamId: string, seasonId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const { data } = await matchQuery()
    .eq("competitions.season_id", seasonId)
    .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`);
  return mapRows(data);
}

/** Matches assigned to Gameweeks, for the public schedule. */
export async function getGameweekMatches(seasonId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG.matches);
  const { data } = await matchQuery()
    .eq("competitions.season_id", seasonId)
    .not("gameweek_id", "is", null);
  return mapRows(data);
}
