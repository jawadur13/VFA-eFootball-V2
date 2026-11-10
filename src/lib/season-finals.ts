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
