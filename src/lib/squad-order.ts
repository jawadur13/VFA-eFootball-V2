/**
 * Ordering a squad list.
 *
 * The default is the one a team sheet uses — keepers, defenders, midfielders,
 * forwards, and by shirt number inside each — and every other order is a
 * column the reader asked for.
 *
 * Pure, because the interesting parts are the edges: a squad half-entered has
 * players with no number yet, and they belong at the bottom whichever way the
 * column is pointing. Sorting them to the top of a descending list is
 * technically consistent and useless to look at.
 */

export const POSITIONS = ["GK", "DF", "MF", "FW"] as const;
export type Position = (typeof POSITIONS)[number];

const POSITION_ORDER: Record<string, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

/** Columns a squad may be ordered by; the first is the default. */
export const SQUAD_SORT = ["position", "number", "name", "armband"] as const;
export type SquadSort = (typeof SQUAD_SORT)[number];

export type OrderablePlayer = {
  name: string;
  position: string;
  jerseyNo: number | null;
  captainRank: number | null;
};

/** Missing values sort last, ascending or descending. */
const LAST = Number.MAX_SAFE_INTEGER;

export function orderSquad<T extends OrderablePlayer>(
  squad: T[],
  sort: SquadSort,
  ascending: boolean,
): T[] {
  const direction = ascending ? 1 : -1;

  /** Nothing to sort on — no shirt number yet, or no armband. */
  const missing = (player: T): boolean =>
    sort === "number"
      ? player.jerseyNo === null
      : sort === "armband"
        ? player.captainRank === null
        : false;

  const compare = (a: T, b: T): number => {
    switch (sort) {
      case "number":
        return (a.jerseyNo ?? LAST) - (b.jerseyNo ?? LAST);
      case "name":
        return a.name.localeCompare(b.name);
      case "armband":
        return (a.captainRank ?? LAST) - (b.captainRank ?? LAST);
      case "position":
      default:
        return (
          (POSITION_ORDER[a.position] ?? LAST) - (POSITION_ORDER[b.position] ?? LAST)
        );
    }
  };

  return [...squad].sort((a, b) => {
    /*
      Absent values sit out the direction entirely. Turning "shirt number"
      round should show 99 down to 1, not float every unnumbered player to the
      top — they are not the highest number, they are not a number at all.
    */
    const gapA = missing(a);
    const gapB = missing(b);
    if (gapA !== gapB) return gapA ? 1 : -1;

    const primary = compare(a, b) * direction;
    if (primary !== 0) return primary;

    /*
      A tie-break that does not flip with the arrow. Twenty-three players
      sorted by position with the shirt numbers shuffling underneath would look
      like the list had changed rather than turned over.
    */
    const numbers = (a.jerseyNo ?? LAST) - (b.jerseyNo ?? LAST);
    return numbers !== 0 ? numbers : a.name.localeCompare(b.name);
  });
}

/** Does this player match the position dropdown? `all` means everyone. */
export function matchesPosition(player: OrderablePlayer, position: string): boolean {
  return !position || position === "all" || player.position === position;
}
