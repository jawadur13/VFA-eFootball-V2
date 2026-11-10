import { formatCR } from "./engine";
import { lastClosedLot } from "./closed";
import { currentLot, type Snapshot } from "./snapshot";
import { digits, L, soldLine, type Lang } from "./i18n";

/** Short screen-reader line; changes only on a bid or an outcome, never on the clock tick. */
export function announcement(snap: Snapshot | null, lang: Lang): string {
  if (!snap) return "";
  const t = L[lang];
  const club = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name ?? "";
  const cr = (v: number) => `${digits(formatCR(v), lang)} CR`;
  const lot = currentLot(snap);
  if (lot) {
    if (lot.top_bid_tenths === null) return "";
    return `${lot.player_name}: ${cr(lot.top_bid_tenths)}, ${club(lot.top_team_id)} ${t.leads}`;
  }
  const last = lastClosedLot(snap);
  if (!last) return "";
  if (last.status === "unsold") return `${last.player_name} ${t.unsold}`;
  return `${last.player_name} — ${soldLine(lang, club(last.sold_team_id), digits(formatCR(last.sold_price_tenths ?? 0), lang))}`;
}
