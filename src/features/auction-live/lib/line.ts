import { formatCR } from "./engine";
import type { LotRow, Snapshot } from "./snapshot";
import { digits, fill, L, soldLine, type Lang } from "./i18n";

/**
 * One line on where a player stands in the pool, or null for a player simply waiting.
 * `ahead` is the forecast ("comes up in about N"): pass it only where the order is shown.
 * It wins for an unsold player too, since the admin can pick one to come up again.
 * A player still queued when the auction has finished was never sold.
 */
export function lotLine(snap: Snapshot, lot: LotRow, ahead: number | undefined, lang: Lang): string | null {
  const t = L[lang];
  const club = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name ?? "";
  const over = snap.auction.status === "finished" || snap.auction.status === "confirmed";
  if ((lot.status === "queued" || lot.status === "unsold") && ahead !== undefined && !over) {
    if (ahead === 0) return t.upNext;
    return ahead === 1 ? t.comesUpIn1 : fill(t.comesUpIn, { n: digits(String(ahead), lang) });
  }
  switch (lot.status) {
    case "live": return t.onSale;
    case "sold":
      return lot.sold_price_tenths !== null
        ? soldLine(lang, club(lot.sold_team_id), digits(formatCR(lot.sold_price_tenths), lang)) : t.sold;
    case "unsold": return t.unsold;
    case "kept": return fill(t.keptBy, { club: club(lot.kept_team_id) });
    case "withdrawn": return t.withdrawn;
    case "queued": return over ? t.notSold : null;
  }
}
