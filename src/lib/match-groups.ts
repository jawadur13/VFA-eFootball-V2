import { seasonLabel } from "./labels";

type Groupable = {
  seasonNumber: number | null;
  seasonName: string | null;
  gameweekLabel: string | null;
};

export type MatchGroup<T> = { key: string; label: string; matches: T[] };

const NO_GAMEWEEK = "Not yet in a Gameweek";

/**
 * Matches grouped by season plus Gameweek, in the order they first appear.
 * Gameweek 3 of two seasons is two groups, not one; when the list spans more
 * than one season (a club page, "All seasons") each heading starts with the
 * season ("Season 08 · Gameweek 3").
 */
export function groupByGameweek<T extends Groupable>(matches: T[]): MatchGroup<T>[] {
  const seasonOf = (m: T) =>
    m.seasonNumber !== null ? seasonLabel(m.seasonNumber) : (m.seasonName ?? "");
  const spansSeasons = new Set(matches.map(seasonOf)).size > 1;

  const groups = new Map<string, MatchGroup<T>>();
  for (const match of matches) {
    const season = seasonOf(match);
    const gameweek = match.gameweekLabel ?? NO_GAMEWEEK;
    const key = `${season}\u0000${gameweek}`;
    let group = groups.get(key);
    if (!group) {
      const label = spansSeasons && season ? `${season} · ${gameweek}` : gameweek;
      group = { key, label, matches: [] };
      groups.set(key, group);
    }
    group.matches.push(match);
  }
  return [...groups.values()];
}
