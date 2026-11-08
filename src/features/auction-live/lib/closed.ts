import type { LotRow, Snapshot } from "./snapshot";

/** The most recently closed (sold or unsold) lot, by sale order. */
export function lastClosedLot(snap: Snapshot): LotRow | null {
  let best: LotRow | null = null;
  for (const l of snap.lots) {
    if (l.status !== "sold" && l.status !== "unsold") continue;
    if (!best || (l.sale_seq ?? 0) > (best.sale_seq ?? 0)) best = l;
  }
  return best;
}
