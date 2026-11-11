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

/** How many ticked rows the search hides; they stay ticked for later. */
export function hiddenPicked(picked: ReadonlySet<string>, shown: { id: string }[]): number {
  return picked.size - visiblePicked(picked, shown).length;
}
