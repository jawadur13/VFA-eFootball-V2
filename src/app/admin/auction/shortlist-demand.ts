/**
 * Shortlist demand by category, for the admin's Pool tab: built only from the
 * per-player counts the summary RPC returns (migration 0054), so it can never
 * say which club starred whom.
 */

export type DemandLot = { categoryId: string | null; shortlisted: number; status: string };
export type DemandCategory = { id: string; name: string };
export type DemandRow = {
  id: string | null; name: string;
  /** Players in the group still in the pool. */
  players: number;
  /** Of those, how many at least one club has starred. */
  starredPlayers: number;
  /** Stars across the group (a club starring two players counts twice). */
  stars: number;
};

/**
 * One row per category in the admin's order, then the players with no category,
 * leaving out empty groups. Withdrawn players are not in the pool.
 */
export function demandByCategory(lots: DemandLot[], categories: DemandCategory[]): DemandRow[] {
  const groups: DemandRow[] = [
    ...categories.map((c) => ({ id: c.id, name: c.name, players: 0, starredPlayers: 0, stars: 0 })),
    { id: null, name: "No category", players: 0, starredPlayers: 0, stars: 0 },
  ];
  const byId = new Map(groups.map((g) => [g.id, g]));
  for (const l of lots) {
    if (l.status === "withdrawn") continue;
    const g = byId.get(l.categoryId && byId.has(l.categoryId) ? l.categoryId : null)!;
    g.players++;
    if (l.shortlisted > 0) { g.starredPlayers++; g.stars += l.shortlisted; }
  }
  return groups.filter((g) => g.players > 0);
}
