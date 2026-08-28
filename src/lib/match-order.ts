import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];

/** Display order of the four competitions. */
export const COMPETITION_ORDER: Record<Code, number> = { VPL: 1, VCL: 2, VCC: 3, VSS: 4 };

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

// ---------------------------------------------------------------------------
// The admin list, which is the same matches with a different question
// ---------------------------------------------------------------------------

/**
 * Order a **status** puts a match in for somebody entering results.
 *
 * Not alphabetical and not the enum's own order: it is how much attention the
 * row wants. A scheduled match in the current Gameweek is the work; a bye is
 * a row that exists so the table adds up.
 */
const STATUS_ATTENTION: Record<string, number> = {
  live: 1,
  scheduled: 2,
  postponed: 3,
  played: 4,
  bye: 5,
};

/** Enough of an admin row to order it. `status` is what the public list lacks. */
export type AdminOrderable = Orderable & {
  status: string;
  awayName: string | null;
};

/**
 * Columns `/admin/matches` may be ordered by. The first is the default.
 *
 * Whitelisted because the value comes off the URL — `parseListParams` falls
 * back to the first entry for anything else, so a hand-edited link gets the
 * normal list rather than an error.
 */
export const ADMIN_MATCH_SORT = ["gameweek", "match", "competition", "status"] as const;
export type AdminMatchSort = (typeof ADMIN_MATCH_SORT)[number];

/**
 * A comparator for one column, with the usual order underneath it.
 *
 * Every column falls back to `compareMatches`, which matters more than it
 * looks: sorting 190 matches by status alone leaves five blocks in whatever
 * order the rows arrived, and the page changes shape between visits. With the
 * fallback, "sort by status" means "the scheduled ones first, still in
 * Gameweek order" — which is what somebody asking for it wanted.
 */
export function compareAdminMatches(
  field: AdminMatchSort,
  ascending = true,
): (a: AdminOrderable, b: AdminOrderable) => number {
  const rule = (a: AdminOrderable, b: AdminOrderable): number => {
    switch (field) {
      case "match": {
        const home = (a.homeName ?? "").localeCompare(b.homeName ?? "");
        if (home !== 0) return home;
        const away = (a.awayName ?? "").localeCompare(b.awayName ?? "");
        if (away !== 0) return away;
        break;
      }
      case "competition": {
        const comp =
          COMPETITION_ORDER[a.competitionCode] - COMPETITION_ORDER[b.competitionCode];
        if (comp !== 0) return comp;
        break;
      }
      case "status": {
        const attention =
          (STATUS_ATTENTION[a.status] ?? 9) - (STATUS_ATTENTION[b.status] ?? 9);
        if (attention !== 0) return attention;
        break;
      }
      case "gameweek":
        break;
    }
    return compareMatches(a, b);
  };

  return ascending ? rule : (a, b) => -rule(a, b);
}
