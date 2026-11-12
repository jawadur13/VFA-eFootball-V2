"use client";
import { Star } from "lucide-react";
import { ClubBadge } from "@/components/public/team-crest";
import { RemoteImage } from "@/components/public/remote-image";
import { currentLot, type Snapshot } from "../lib/snapshot";
import { formatCR } from "../lib/engine";
import { digits, fill, L, soldLine, type Lang } from "../lib/i18n";
import { SPONSOR, sponsorShown } from "@/lib/sponsor";
import { CashlyMark } from "@/components/sponsor/cashly-mark";
import { Countdown } from "./Countdown";
import { lastClosedLot } from "../lib/closed";

/**
 * The player on sale. It lays itself out by its own width (a container query), so it reads the
 * same in a phone column, a tablet half-column and a full desktop row. A fixed minimum height
 * (180 px on phones, 280 px from md) keeps the page still when a player comes and goes.
 * `projector` scales the numerals up from 1920 px (the public view on a big screen); those sizes
 * are marked important because the container-query sizes come later in the stylesheet.
 */
export function LotCard({ snap, serverNow, lang, showCountdownOnPhone = false, projector = false, starred = false }: {
  snap: Snapshot; serverNow: () => number; lang: Lang; showCountdownOnPhone?: boolean; projector?: boolean;
  /** The player on sale is on this visitor's shortlist: a ★ badge and a gold ring, both out of the flow. */
  starred?: boolean;
}) {
  const t = L[lang];
  const lot = currentLot(snap);
  const shell = "min-h-[180px] rounded-2xl bg-bg-elev shadow-e2 wide:min-h-[280px]";
  if (!lot) {
    const last = lastClosedLot(snap);
    const buyer = last?.status === "sold" ? snap.clubs.find((c) => c.team_id === last.sold_team_id)?.name : undefined;
    return (
      <section className={`${shell} relative flex flex-col items-center justify-center gap-2 p-6 text-center`}>
        {last?.status === "sold" ? (
          // The stamp, and under it the partner line: decorative like the stamp, and out of the flow
          // with it, so neither moves anything. The line is left off the phone layout, where the card is
          // narrow enough for it to run into the sold line.
          <span aria-hidden="true" className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
            <span className="sold-stamp">{t.sold}</span>
            {sponsorShown("soldStamp") ? (
              <span className="inline-flex items-center gap-1 text-small text-fg-muted phone:hidden">
                <CashlyMark className="size-3.5" />
                {fill(t.partnerSold, { name: SPONSOR.name })}
              </span>
            ) : null}
          </span>
        ) : null}
        {last ? (
          <p className={`min-w-0 break-words text-title font-display text-fg ${projector ? "min-[1920px]:text-[clamp(2.5rem,2.6vw,4.5rem)]" : ""}`}>
            {last.player_name} — {last.status === "sold"
              ? (buyer && last.sold_price_tenths !== null ? soldLine(lang, buyer, digits(formatCR(last.sold_price_tenths), lang)) : t.sold)
              : t.unsold}
          </p>
        ) : null}
        <p className={`text-body text-fg-muted ${projector ? "min-[1920px]:text-subtitle" : ""}`}>{snap.auction.status === "finished" ? t.ended : t.next}</p>
      </section>
    );
  }
  const leader = snap.clubs.find((c) => c.team_id === lot.top_team_id);
  const category = snap.categories.find((c) => c.id === lot.category_id)?.name;
  return (
    <div className="@container min-w-0">
      <section className={`${shell} relative grid content-center gap-3 p-4 @lg:grid-cols-[auto_1fr_auto] @lg:items-center @lg:gap-6 @lg:p-6 ${starred ? "ring-1 ring-gold/60" : ""}`}>
        {starred ? (
          // Absolute, so it never moves the card's content (or the bid bar under it). Just the star in a
          // narrow card, where the photo sits centred at the top; the words from @lg.
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-gold/50 px-2 py-0.5 text-small font-medium text-gold">
            <Star aria-hidden className="size-3.5 fill-current" />
            <span className="sr-only @lg:not-sr-only">{t.onShortlist}</span>
          </span>
        ) : null}
        <div className={`mx-auto size-16 overflow-hidden rounded-2xl bg-bg-hover @lg:mx-0 @lg:size-28 ${projector ? "min-[1920px]:size-44!" : ""}`}>
          {lot.photo_url ? <RemoteImage src={lot.photo_url} alt="" width={projector ? 176 : 112} height={projector ? 176 : 112} className="size-full object-cover" /> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-1 text-center @lg:text-left">
          <span className={`text-small text-fg-subtle ${projector ? "min-[1920px]:text-subtitle" : ""}`}>
            {category ? <span className="font-medium text-gold">{category} · </span> : null}
            {lot.position} · {t.prev}: {lot.prev_club_name ?? t.didntPlay}
          </span>
          <h2 className={`min-w-0 break-words text-title font-display text-fg @lg:text-display ${projector ? "min-[1920px]:text-[clamp(3.5rem,3.8vw,6.5rem)]! min-[1920px]:leading-tight!" : ""}`}>{lot.player_name}</h2>
          <p className={`text-body text-fg-muted ${projector ? "min-[1920px]:text-subtitle" : ""}`}>
            {lot.top_bid_tenths === null ? t.noBids
              : <>{t.current} <span className={`font-display text-title text-gold ${projector ? "min-[1920px]:text-[clamp(2.5rem,2.8vw,4.5rem)]" : ""}`}>{digits(formatCR(lot.top_bid_tenths), lang)} CR</span> · {t.leading}: <span className="inline-flex items-center gap-1.5 align-middle text-fg">{leader ? <ClubBadge name={leader.name} logoUrl={leader.logo_url} size={20} className="shrink-0" /> : null}{leader?.name}</span></>}
          </p>
          {snap.auction.status === "paused" ? <span className="text-small font-medium text-warning">{t.paused}</span> : null}
        </div>
        <div className={showCountdownOnPhone ? undefined : "phone:hidden"}>
          <Countdown snap={snap} serverNow={serverNow} lang={lang} projector={projector} />
        </div>
      </section>
    </div>
  );
}
