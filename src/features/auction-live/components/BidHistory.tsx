import { formatCR } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";
import { lastClosedLot } from "../lib/closed";
import { digits, L, type Lang } from "../lib/i18n";

export function BidHistory({ snap, lang }: { snap: Snapshot; lang: Lang }) {
  const t = L[lang];
  const lotId = snap.auction.current_lot_id ?? lastClosedLot(snap)?.id ?? snap.bids[0]?.lot_id ?? null;
  const bids = snap.bids.filter((b) => b.lot_id === lotId).slice(0, 12);
  return (
    <section className="rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 className="text-subtitle font-display text-fg">{t.bids}</h3>
      <ol className="mt-2 flex flex-col gap-1 text-small tabular-nums">
        {bids.length === 0 ? <li className="text-fg-muted">{t.noBids}</li> : bids.map((b) => (
          <li key={b.id} className="flex justify-between">
            <span>{snap.clubs.find((c) => c.team_id === b.team_id)?.name}{b.on_behalf ? ` (${t.byAdmin})` : ""}</span>
            <span className="text-fg">{digits(formatCR(b.amount_tenths), lang)}</span>
          </li>))}
      </ol>
    </section>
  );
}
