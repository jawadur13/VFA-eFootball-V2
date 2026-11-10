/**
 * Which players `/players` shows before anyone has searched or filtered.
 *
 * The directory used to open on everyone, which in the weeks around an auction
 * means a screen of free-agent goalkeepers. The default is now the current
 * squads; with no squads at all it is the season's top scorers; and the moment
 * somebody types or picks a filter it is everyone again, free agents included,
 * because they asked.
 */
export type DirectoryView = "squads" | "scorers" | "all";

export function chooseDirectoryView(
  players: { clubSlug: string | null }[],
  explicit: boolean,
): DirectoryView {
  if (explicit || players.length === 0) return "all";
  return players.some((player) => player.clubSlug !== null) ? "squads" : "scorers";
}

export function onlyWithClub<T extends { clubSlug: string | null }>(players: T[]): T[] {
  return players.filter((player) => player.clubSlug !== null);
}

export function onlyFreeAgents<T extends { clubSlug: string | null }>(players: T[]): T[] {
  return players.filter((player) => player.clubSlug === null);
}

/** The Club filter's value for players with no club. */
export const FREE_AGENT_VALUE = "free";
