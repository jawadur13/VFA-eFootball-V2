"use client";
import { RemoteImage } from "@/components/public/remote-image";
import { currentLot, type Snapshot } from "../lib/snapshot";
import { formatCR } from "../lib/engine";
import { digits, L, soldLine, type Lang } from "../lib/i18n";
import { Countdown } from "./Countdown";
import { lastClosedLot } from "../lib/closed";

export function LotCard({ snap, serverNow, lang, showCountdownOnPhone = false }: { snap: Snapshot; serverNow: () => number; lang: Lang; showCountdownOnPhone?: boolean }) {
  const t = L[lang];
  const lot = currentLot(snap);
  if (!lot) {
    const last = lastClosedLot(snap);
    const buyer = last?.status === "sold" ? snap.clubs.find((c) => c.team_id === last.sold_team_id)?.name : undefined;
    return (
      <section className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-bg-elev p-6 text-center shadow-e2">
        {last ? (
          <p className="min-w-0 break-words text-title font-display text-fg">
            {last.player_name} — {last.status === "sold"
              ? (buyer && last.sold_price_tenths !== null ? soldLine(lang, buyer, digits(formatCR(last.sold_price_tenths), lang)) : t.sold)
              : t.unsold}
          </p>
        ) : null}
        <p className="text-body text-fg-muted">{snap.auction.status === "finished" ? t.ended : t.next}</p>
      </section>
    );
  }
  const leader = snap.clubs.find((c) => c.team_id === lot.top_team_id);
  const category = snap.categories.find((c) => c.id === lot.category_id)?.name;
  return (
    <section className="grid gap-3 rounded-2xl bg-bg-elev p-4 shadow-e2 sm:gap-6 sm:p-6 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <div className="mx-auto size-16 overflow-hidden rounded-2xl bg-bg-hover sm:mx-0 sm:size-28">
        {lot.photo_url ? <RemoteImage src={lot.photo_url} alt="" width={112} height={112} className="size-full object-cover" /> : null}
      </div>
      <div className="flex flex-col gap-1 text-center sm:text-left">
        <span className="text-small text-fg-subtle">
          {category ? <span className="font-medium text-gold">{category} · </span> : null}
          {lot.position} · {t.prev}: {lot.prev_club_name ?? t.didntPlay}
        </span>
        <h2 className="min-w-0 break-words text-title font-display text-fg sm:text-display">{lot.player_name}</h2>
        <p className="text-body text-fg-muted">
          {lot.top_bid_tenths === null ? t.noBids
            : <>{t.current} <span className="font-display text-title text-gold">{digits(formatCR(lot.top_bid_tenths), lang)} CR</span> · {t.leading}: <span className="text-fg">{leader?.name}</span></>}
        </p>
        {snap.auction.status === "paused" ? <span className="text-small font-medium text-warning">{t.paused}</span> : null}
      </div>
      <div className={showCountdownOnPhone ? undefined : "max-md:hidden"}>
        <Countdown snap={snap} serverNow={serverNow} lang={lang} />
      </div>
    </section>
  );
}
