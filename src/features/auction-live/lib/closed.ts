import type { LotRow, Snapshot } from "./snapshot";

const at = (l: LotRow) => (l.ends_at ? Date.parse(l.ends_at) : -Infinity);

/**
 * The most recently closed (sold or unsold) lot. ends_at is the close time for
 * both outcomes; ties fall back to sale_seq, then order_no. No ends_at sorts last.
 */
export function lastClosedLot(snap: Snapshot): LotRow | null {
  let best: LotRow | null = null;
  for (const l of snap.lots) {
    if (l.status !== "sold" && l.status !== "unsold") continue;
    if (!best) { best = l; continue; }
    const d = at(l) - at(best) || (l.sale_seq ?? 0) - (best.sale_seq ?? 0) || l.order_no - best.order_no;
    if (d > 0) best = l;
  }
  return best;
}
