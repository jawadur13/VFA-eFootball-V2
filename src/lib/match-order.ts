import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];

/** Display order of the four competitions. */
const COMPETITION_ORDER: Record<Code, number> = { VPL: 1, VCL: 2, VCC: 3, VSS: 4 };

/**
 * Just enough of a match to put it in order.
 *
 * A structural type rather than `PublicMatch`, so the rule lives beside the
 * other testable logic instead of inside a module that imports `server-only`
 * and cannot be loaded by a test.
 */
export type Orderable = {
  competitionCode: Code;
  gameweekNumber: number | null;
  roundNumber: number | null;
  createdAt: string;
  homeName: string | null;
};

/**
 * The order matches are shown in.
 *
 * A match has no date — VFA schedules by Gameweek and nothing else — so this
 * is the whole of it: Gameweek, then competition, then round, then the order
 * the rows were written, then the club's name.
 *
 * The fourth rule is what carries an imported season. The older VFA seasons
 * are a raw list of results: no Gameweeks, and for the cups nobody now knows
 * which round a match belonged to. Every rule above ties, so the last one
 * decides the entire page — and sorting a season alphabetically by home club
 * turns it into "all of Arsenal's matches, then all of Bayern's". Insertion
 * order gives back whatever order the list was written in, which for a list
 * of results is very likely the order they were played.
 */
export function compareMatches(a: Orderable, b: Orderable): number {
  const gw = byNumber(a.gameweekNumber, b.gameweekNumber);
  if (gw !== 0) return gw;

  const comp =
    COMPETITION_ORDER[a.competitionCode] - COMPETITION_ORDER[b.competitionCode];
  if (comp !== 0) return comp;

  const round = byNumber(a.roundNumber, b.roundNumber);
  if (round !== 0) return round;

  const written = a.createdAt.localeCompare(b.createdAt);
  if (written !== 0) return written;

  return (a.homeName ?? "").localeCompare(b.homeName ?? "");
}

/**
 * Lower first, with a missing value last.
 *
 * Written out rather than `(a ?? Infinity) - (b ?? Infinity)`, which was the
 * old form and is broken in exactly the case that matters most here:
 * `Infinity - Infinity` is **NaN**, not 0. NaN is `!== 0`, so the comparison
 * returned NaN and every rule below it — competition, round, name — never ran.
 *
 * Two matches with no Gameweek is not a corner case. It is every match of
 * every imported season, and it was the reason an archive came back in no
 * particular order at all.
 */
export function byNumber(a: number | null, b: number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}
