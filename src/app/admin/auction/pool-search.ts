import { matchesText } from "@/lib/filter";

/**
 * The setup pool's search (U2 d): the same matching as every other search on
 * the site — accents and case ignored, every word somewhere in the name — so
 * "aguero" finds Agüero and "haland" finds nobody.
 */
export function searchPool<T extends { name: string }>(lots: T[], query: string): T[] {
  return query.trim() ? lots.filter((lot) => matchesText([lot.name], query)) : lots;
}

/**
 * What a bulk action acts on: the ticked rows the search still shows, in list
 * order. A row ticked before the search hid it is never moved unseen.
 */
export function visiblePicked(picked: ReadonlySet<string>, shown: { id: string }[]): string[] {
  return shown.filter((lot) => picked.has(lot.id)).map((lot) => lot.id);
}

/**
 * Ticked rows that are not on screen, by what hid them: the search (the row
 * passes the category/position filters but not the search) or the filters.
 * They stay ticked for later and are never moved unseen. Ids no longer in the
 * pool at all (withdrawn since) are not counted.
 */
export function hiddenPicked(
  picked: ReadonlySet<string>,
  pool: { id: string }[],
  filtered: { id: string }[],
  shown: { id: string }[],
): { search: number; filters: number } {
  const inPool = new Set(pool.map((l) => l.id));
  const passFilters = new Set(filtered.map((l) => l.id));
  const onScreen = new Set(shown.map((l) => l.id));
  let search = 0;
  let filters = 0;
  for (const id of picked) {
    if (!inPool.has(id) || onScreen.has(id)) continue;
    if (passFilters.has(id)) search += 1;
    else filters += 1;
  }
  return { search, filters };
}

/** The note under the bulk bar for ticks the list is hiding, or null. */
export function hiddenPickedNote(hidden: { search: number; filters: number }): string | null {
  const total = hidden.search + hidden.filters;
  if (total === 0) return null;
  const why =
    hidden.search > 0 && hidden.filters > 0
      ? `${hidden.search} by the search, ${hidden.filters} by the filters`
      : hidden.search > 0
        ? "by the search"
        : "by the filters";
  return `${total} more ticked but hidden ${hidden.search > 0 && hidden.filters > 0 ? `(${why})` : why}. Only the ticked players shown are moved.`;
}
