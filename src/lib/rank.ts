/**
 * Where a player stands on a leaderboard. Level players share a rank (1, 2, 2, 4),
 * and a player with none of the stat is not ranked at all.
 */
export function leagueRank<K extends string>(
  rows: ({ playerId: string } & { [P in K]?: number })[],
  playerId: string,
  key: K,
): { rank: number; of: number; tied: boolean } | null {
  const own = rows.find((r) => r.playerId === playerId);
  const value = own?.[key] ?? 0;
  if (!own || value <= 0) return null;

  const above = rows.filter((r) => (r[key] ?? 0) > value).length;
  const level = rows.filter((r) => (r[key] ?? 0) === value).length;
  const of = rows.filter((r) => (r[key] ?? 0) > 0).length;
  return { rank: above + 1, of, tied: level > 1 };
}
