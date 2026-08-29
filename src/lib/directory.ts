/**
 * The player directory — every player in the league on one page.
 *
 * A club's squad and this list are the same rows asked a different question.
 * A squad is "who plays for Beast Era", and it arrives already grouped, so
 * position order is the only order that makes sense. A directory is "find me
 * a player", and the person reading it may know the name, the club, or only
 * the position.
 *
 * So the ordering is `orderSquad`'s, reused rather than rewritten — it already
 * knows that an unnumbered player is not shirt number infinity and that a
 * tie-break must not flip when the arrow does — with one order of its own on
 * top: **by club**, which turns the directory back into a run of squads.
 */
import { matchesText } from "@/lib/filter";
import {
  orderSquad,
  type OrderablePlayer,
  type SquadSort,
} from "@/lib/squad-order";

export type DirectoryPlayer = OrderablePlayer & {
  id: string;
  clubName: string | null;
  clubSlug: string | null;
};

/** Orders the directory offers. The first is the default. */
export const DIRECTORY_SORT = ["club", "name", "position", "number"] as const;
export type DirectorySort = (typeof DIRECTORY_SORT)[number];

/**
 * Club first, then the squad order inside it.
 *
 * A player with no club sorts last whichever way the arrow points, for the
 * same reason a missing shirt number does: "no club" is not a club name that
 * happens to come after Wretchedly Terrible FC.
 */
function byClub<T extends DirectoryPlayer>(list: T[], ascending: boolean): T[] {
  const direction = ascending ? 1 : -1;
  const grouped = orderSquad(list, "position", true);

  return [...grouped].sort((a, b) => {
    const gapA = a.clubName === null;
    const gapB = b.clubName === null;
    if (gapA !== gapB) return gapA ? 1 : -1;
    if (gapA && gapB) return 0;

    const club = (a.clubName ?? "").localeCompare(b.clubName ?? "") * direction;
    // 0 keeps the position order this list already carries — Array.sort is
    // stable, so the club's players stay in squad order underneath.
    return club;
  });
}

export function orderDirectory<T extends DirectoryPlayer>(
  list: T[],
  sort: DirectorySort,
  ascending: boolean,
): T[] {
  return sort === "club"
    ? byClub(list, ascending)
    : orderSquad(list, sort as SquadSort, ascending);
}

/**
 * Search, club and position together.
 *
 * The search covers the club's name as well as the player's, because "who is
 * at Mystic Spyder" is asked of a search box at least as often as it is asked
 * of a dropdown.
 */
export function filterDirectory<T extends DirectoryPlayer>(
  list: T[],
  filters: { q?: string; club?: string; position?: string },
): T[] {
  const { q = "", club = "", position = "" } = filters;

  return list.filter((player) => {
    if (club && club !== "all" && player.clubSlug !== club) return false;
    if (position && position !== "all" && player.position !== position)
      return false;
    return matchesText([player.name, player.clubName], q);
  });
}
