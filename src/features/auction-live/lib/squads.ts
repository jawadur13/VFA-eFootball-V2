import type { Position } from "./engine";
import type { LotRow, Snapshot } from "./snapshot";
import { squadOf } from "./pool";

/** The squad views and the sales feed, from the snapshot alone (no reads). */

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

export type SquadSummary = {
  players: LotRow[];
  byPosition: Record<Position, number>;
  kept: number;
  bought: number;
  /** Spent on players bought at the auction, in tenths. */
  spentTenths: number;
};

/** One club's squad: kept players then those bought (as squadOf), counted by position. */
export function squadSummary(s: Snapshot, teamId: string): SquadSummary {
  const players = squadOf(s, teamId);
  const byPosition = Object.fromEntries(POSITIONS.map((p) => [p, 0])) as Record<Position, number>;
  let kept = 0;
  let spentTenths = 0;
  for (const l of players) {
    byPosition[l.position]++;
    if (l.status === "kept") kept++;
    else spentTenths += l.sold_price_tenths ?? 0;
  }
  return { players, byPosition, kept, bought: players.length - kept, spentTenths };
}

export type SalesStats = {
  sold: number; unsold: number; spentTenths: number;
  /** The highest price paid so far (the earliest such sale on a tie). */
  top: LotRow | null;
};

/** Every sale so far, the latest first. */
export function salesFeed(s: Snapshot): LotRow[] {
  return s.lots
    .filter((l) => l.status === "sold")
    .sort((a, b) => (b.sale_seq ?? 0) - (a.sale_seq ?? 0));
}

/** How the auction is going: players sold and unsold, money spent, the top price. */
export function salesStats(s: Snapshot): SalesStats {
  let sold = 0, unsold = 0, spentTenths = 0;
  let top: LotRow | null = null;
  for (const l of s.lots) {
    if (l.status === "unsold") unsold++;
    if (l.status !== "sold") continue;
    sold++;
    spentTenths += l.sold_price_tenths ?? 0;
    const p = l.sold_price_tenths ?? 0;
    const tp = top?.sold_price_tenths ?? -1;
    if (p > tp || (p === tp && (l.sale_seq ?? 0) < (top?.sale_seq ?? 0))) top = l;
  }
  return { sold, unsold, spentTenths, top };
}
