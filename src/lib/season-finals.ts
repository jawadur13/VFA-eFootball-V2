import { findFinal, type BracketRow } from "./season-champion";

/**
 * The final of every knockout competition in a season, found with the same rule
 * the close dialog uses (`findFinal`), so a card that links to "the final" and
 * the champion that was crowned can never name different matches.
 *
 * A competition whose bracket is empty or ambiguous has no entry; the page then
 * simply shows no link rather than guessing one.
 */

export type FinalCandidate = BracketRow & { competitionId: string };

export function finalsByCompetition<T extends FinalCandidate>(
  rows: readonly T[],
): Map<string, T> {
  const byCompetition = new Map<string, T[]>();
  for (const row of rows) {
    const list = byCompetition.get(row.competitionId);
    if (list) list.push(row);
    else byCompetition.set(row.competitionId, [row]);
  }

  const finals = new Map<string, T>();
  for (const [competitionId, list] of byCompetition) {
    const final = findFinal(list);
    if (!final || final === "ambiguous") continue;
    // `findFinal` hands back the row it was given; this keeps the caller's own fields on it.
    const own = list.find((row) => row.id === final.id);
    if (own) finals.set(competitionId, own);
  }
  return finals;
}

export type FinalScoreInput = {
  homeScore: number | null;
  awayScore: number | null;
  homePens: number | null;
  awayPens: number | null;
  homeSlug: string | null;
  awaySlug: string | null;
};

/**
 * "2–1", written from the champion's side when it can tell which side that is,
 * with the shoot-out appended when one settled it. Null when the final has no
 * score on record.
 */
export function finalScoreLabel(
  final: FinalScoreInput,
  championSlug: string | null,
): string | null {
  if (final.homeScore === null || final.awayScore === null) return null;
  const flip = championSlug !== null && final.awaySlug === championSlug && final.homeSlug !== championSlug;
  const [a, b] = flip ? [final.awayScore, final.homeScore] : [final.homeScore, final.awayScore];
  const shootout =
    final.homePens !== null && final.awayPens !== null
      ? flip
        ? ` (${final.awayPens}–${final.homePens} pens)`
        : ` (${final.homePens}–${final.awayPens} pens)`
      : "";
  return `${a}–${b}${shootout}`;
}

export type SeasonFinal = {
  competitionId: string;
  matchId: string;
  status: string;
  homeName: string | null;
  homeSlug: string | null;
  homeLogo: string | null;
  awayName: string | null;
  awaySlug: string | null;
  awayLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homePens: number | null;
  awayPens: number | null;
  winnerTeamId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
};

type Side = { name: string; slug: string; logo_url: string | null } | null;

/** A knockout match row as the read selects it. */
export type RawFinalRow = {
  id: string;
  competition_id: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  home_pens: number | null;
  away_pens: number | null;
  winner_team_id: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  next_match_id: string | null;
  bracket_slot: string | null;
  is_two_legged: boolean;
  tie_id: string | null;
  leg: number | null;
  decider_match_id: string | null;
  stages: { id: string; order: number };
  rounds: { number: number; label: string | null } | null;
  home: Side;
  away: Side;
};

/** One row in the shape findFinal reads, keeping the raw row for display. */
export function toFinalCandidate(m: RawFinalRow): FinalCandidate & { raw: RawFinalRow } {
  return {
    id: m.id,
    competitionId: m.competition_id,
    stageId: m.stages.id,
    stageOrder: m.stages.order,
    roundNumber: m.rounds?.number ?? null,
    roundLabel: m.rounds?.label ?? null,
    bracketSlot: m.bracket_slot,
    nextMatchId: m.next_match_id,
    isTwoLegged: m.is_two_legged,
    tieId: m.tie_id,
    leg: m.leg,
    deciderMatchId: m.decider_match_id,
    status: m.status,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
    winnerTeamId: m.winner_team_id,
    raw: m,
  };
}

export function toSeasonFinal(competitionId: string, m: RawFinalRow): SeasonFinal {
  return {
    competitionId,
    matchId: m.id,
    status: m.status,
    homeName: m.home?.name ?? null,
    homeSlug: m.home?.slug ?? null,
    homeLogo: m.home?.logo_url ?? null,
    awayName: m.away?.name ?? null,
    awaySlug: m.away?.slug ?? null,
    awayLogo: m.away?.logo_url ?? null,
    homeScore: m.home_score,
    awayScore: m.away_score,
    homePens: m.home_pens,
    awayPens: m.away_pens,
    winnerTeamId: m.winner_team_id,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
  };
}

/**
 * The final, but only when it is played and its winner is the club the honours
 * crowned. A season's champion can be set by hand, and a link that shows a
 * different club winning would contradict the card it sits on.
 */
export function finalFor(
  final: SeasonFinal | null | undefined,
  championTeamId: string | null,
): SeasonFinal | null {
  if (!final || !championTeamId) return null;
  if (final.status !== "played" || final.winnerTeamId !== championTeamId) return null;
  return final;
}

/** A league's knockout is a playoff, and says so. */
export function finalLinkLabel(isLeague: boolean): string {
  return isLeague ? "Playoff final" : "Final";
}
