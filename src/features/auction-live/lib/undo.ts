/** Which sale "Undo last sale" would undo: the lot, and its sale number. */
export type SaleId = { lotId: string; seq: number };

type SoldLike = { id: string; status: string; sale_seq: number | null };

/** The latest sale (highest `sale_seq` among sold lots), or null when nothing is sold. */
export function lastSaleOf(lots: SoldLike[]): SaleId | null {
  let best: SaleId | null = null;
  for (const l of lots) {
    if (l.status !== "sold" || l.sale_seq === null) continue;
    if (!best || l.sale_seq > best.seq) best = { lotId: l.id, seq: l.sale_seq };
  }
  return best;
}

/**
 * True when a sale newer than the one the undo dialog was opened for has come
 * in, so Confirm would undo a different sale than the one the admin read.
 *
 * A sale number is `max + 1`, so after an undo the next sale reuses it: the
 * same number on another lot is a newer sale too. A sale that disappeared
 * (undone from another tab) is not a newer one.
 */
export function newerSaleSince(opened: SaleId | null, now: SaleId | null): boolean {
  if (!opened || !now) return false;
  return now.seq > opened.seq || (now.seq === opened.seq && now.lotId !== opened.lotId);
}
