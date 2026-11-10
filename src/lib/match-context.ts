import { THIRD_PLACE } from "@/lib/season-champion";

/** Pure shaping for the match page's context lines. */

export type KnockoutRound = { number: number; label: string | null };

const roundName = (r: KnockoutRound): string => r.label ?? `Round ${r.number}`;

/**
 * "Semi-final · agg. 2–2 → Final": the round, the aggregate when there is one,
 * and the round the winner moves on to.
 *
 * `rounds` is the knockout stage's own round list; pass null for a league or
 * group match so the path is not invented for a stage that has none.
 */
export function stagePath(input: {
  roundNumber: number | null;
  roundLabel: string | null;
  /** The match's bracket slot, which can name the third-place game when the round does not. */
  bracketSlot?: string | null;
  rounds: KnockoutRound[] | null;
  aggregate: { home: number; away: number } | null;
}): string | null {
  const { roundNumber, roundLabel, bracketSlot, rounds, aggregate } = input;
  if (roundNumber === null || !rounds || rounds.length === 0) return null;

  const here = roundLabel ?? `Round ${roundNumber}`;
  const isThird = THIRD_PLACE.test(bracketSlot ?? "") || THIRD_PLACE.test(roundLabel ?? "");
  const next = isThird
    ? undefined
    : rounds
        // A third-place round is where the losers go, not the next step for a winner.
        .filter((r) => r.number > roundNumber && !THIRD_PLACE.test(r.label ?? ""))
        .sort((a, b) => a.number - b.number)[0];

  const head = aggregate ? `${here} · agg. ${aggregate.home}–${aggregate.away}` : here;
  return next ? `${head} → ${roundName(next)}` : head;
}

/**
 * Standings hold one live table per stage, not a history, so the honest label
 * depends on whether the season is over: final for an archive, "now" otherwise.
 */
export function positionHeading(archived: boolean): string {
  return archived ? "Final league position" : "League position now";
}
