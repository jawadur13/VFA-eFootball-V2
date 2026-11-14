import type { Position } from "./engine";
import type { LotRow, Snapshot } from "./snapshot";
import { aheadOf, queueOrder } from "./pool";

/**
 * What the shortlist tells its owner, worked out from the snapshot alone: no reads,
 * no writes, nothing the bidding depends on.
 */

const isRunning = (s: Snapshot) => s.auction.status === "live" || s.auction.status === "paused";
const isOver = (s: Snapshot) => s.auction.status === "finished" || s.auction.status === "confirmed";

/**
 * The starred player who comes up soonest, and how many players come up before them
 * (the one on sale counts), and whether they are next in the queue. Null outside a running auction, or with no starred player
 * still to come. A forecast, like `queueOrder`.
 */
export function nearestStarred(s: Snapshot, playerIds: readonly string[]): { lot: LotRow; ahead: number; next: boolean } | null {
  if (!isRunning(s) || playerIds.length === 0) return null;
  const starred = new Set(playerIds);
  const queue = queueOrder(s);
  const i = queue.findIndex((l) => starred.has(l.player_id));
  if (i < 0) return null;
  const lot = queue[i];
  // `next`: nobody else is queued before them (only the player on sale, if any).
  return { lot, ahead: aheadOf(s).get(lot.id) ?? 0, next: i === 0 };
}

/** The starred player on sale right now, if any. */
export function starredOnSale(s: Snapshot, playerIds: readonly string[]): LotRow | null {
  if (!isRunning(s)) return null;
  const lot = s.lots.find((l) => l.id === s.auction.current_lot_id && l.status === "live");
  return lot && playerIds.includes(lot.player_id) ? lot : null;
}

/** Where the starred players stand. `toMe` is the part of `sold` bought by `myTeamId`. */
export type Tally = {
  total: number; toCome: number; onSale: number; sold: number; toMe: number;
  unsold: number; kept: number; withdrawn: number;
};

/**
 * The starred players by outcome. A player still queued once the auction is over was
 * never sold, so counts as unsold then (as the pool's "Not sold" line does).
 */
export function shortlistTally(s: Snapshot, playerIds: readonly string[], myTeamId?: string | null): Tally {
  const starred = new Set(playerIds);
  const over = isOver(s);
  const t: Tally = { total: 0, toCome: 0, onSale: 0, sold: 0, toMe: 0, unsold: 0, kept: 0, withdrawn: 0 };
  for (const l of s.lots) {
    if (!starred.has(l.player_id)) continue;
    t.total++;
    switch (l.status) {
      case "queued": if (over) t.unsold++; else t.toCome++; break;
      case "live": t.onSale++; break;
      case "sold": t.sold++; if (myTeamId && l.sold_team_id === myTeamId) t.toMe++; break;
      case "unsold": t.unsold++; break;
      case "kept": t.kept++; break;
      case "withdrawn": t.withdrawn++; break;
    }
  }
  return t;
}

/** The outcome chips on the shortlist: null = all. */
export type ShortlistFilter = "toCome" | "sold" | "unsold";

/** Whether a starred player belongs under a chip. "To come" includes the one on sale. */
export function inShortlistFilter(s: Snapshot, l: LotRow, f: ShortlistFilter | null): boolean {
  if (f === null) return true;
  const over = isOver(s);
  switch (f) {
    case "toCome": return !over && (l.status === "queued" || l.status === "live");
    case "sold": return l.status === "sold";
    case "unsold": return l.status === "unsold" || (over && l.status === "queued");
  }
}

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

/**
 * The starred players a club can still buy, by position: those yet to be sold
 * (queued, unsold, or on sale now). Kept, sold and withdrawn players are gone.
 */
export function positionCoverage(s: Snapshot, playerIds: readonly string[]): Record<Position, number> {
  const starred = new Set(playerIds);
  const out = Object.fromEntries(POSITIONS.map((p) => [p, 0])) as Record<Position, number>;
  if (isOver(s)) return out;
  for (const l of s.lots) {
    if (!starred.has(l.player_id)) continue;
    if (l.status === "queued" || l.status === "unsold" || l.status === "live") out[l.position]++;
  }
  return out;
}

/**
 * Goalkeepers a club still needs that its shortlist does not cover: the club's own
 * need when it is known (a manager), else the rulebook's two for a squad. 0 when the
 * shortlist is fine, the auction is over, or the shortlist is too short to judge (under 3).
 */
export function goalkeeperGap(s: Snapshot, playerIds: readonly string[], gkNeeded: number | null): number {
  if (isOver(s) || playerIds.length < 3) return 0;
  const need = gkNeeded ?? 2;
  return Math.max(0, need - positionCoverage(s, playerIds).GK);
}
