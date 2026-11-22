"use client";
import { useCallback, useEffect, useState } from "react";
import { findOpenAuction } from "../client/load";
import { useAuction } from "../client/use-auction";
import { announcement } from "../lib/announce";
import { currentLot, type Snapshot } from "../lib/snapshot";
import { L, useLiveLang, type Lang } from "../lib/i18n";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { LotCard } from "./LotCard";
import { ClubSquads } from "./ClubSquads";
import { BidHistory } from "./BidHistory";
import { UpcomingSkeleton, UpcomingView } from "./UpcomingView";
import { AuctionPartnerBar, ProjectorPartner } from "./PartnerBar";
import { PoolBrowser } from "./PoolBrowser";
import { NextUp } from "./NextUp";
import { SalesFeed } from "./SalesFeed";
import { useShortlist } from "../client/use-shortlist";

export function LiveView() {
  const [lang, toggle] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  const [lookupError, setLookupError] = useState(false);
  const lookup = useCallback(() => {
    findOpenAuction().then(
      (v) => { setLookupError(false); setId(v); },
      () => setLookupError(true),
    );
  }, []);
  useEffect(() => { lookup(); }, [lookup]);
  // Viewers spread their ticks over 1.5 s so a crowd doesn't arrive at once.
  const { snap, serverNow, error, reload } = useAuction(id ?? null, { tickJitterMs: 1500 });
  const t = L[lang];
  const retryBtn = (onClick: () => void) => (
    <button type="button" onClick={onClick} className="min-h-11 w-fit rounded-md border border-border px-4 text-small text-fg">{t.retry}</button>
  );
  let body;
  if (lookupError) {
    body = <div className="flex flex-col items-start gap-3"><p role="alert" className="text-body text-danger">{t.loadError}</p>{retryBtn(lookup)}</div>;
  } else if (id === null) {
    body = <p className="text-body text-fg-muted">{t.noAuction}</p>;
  } else if (!snap && error) {
    body = <div className="flex flex-col items-start gap-3"><p role="alert" className="text-body text-danger">{t.loadError}</p>{retryBtn(reload)}</div>;
  } else if (!snap) {
    body = <UpcomingSkeleton lang={lang} />;
  } else if (snap.auction.status === "setup") {
    body = <UpcomingView snap={snap} lang={lang} />;
  } else {
    body = (
      <>
        {error ? <p role="alert" className="rounded-md bg-bg-elev px-4 py-2 text-small text-warning">{t.refreshFailed}</p> : null}
        <LiveLayout snap={snap} serverNow={serverNow} lang={lang} />
      </>
    );
  }
  // From 1920 px the view breaks out of the site's 1152 px column (up to 1760 px) for a projector.
  return (
    <div lang={lang} className="mx-auto flex w-full max-w-6xl flex-col gap-6 py-6 min-[1920px]:w-auto min-[1920px]:max-w-none min-[1920px]:mx-[calc(50%_-_min(880px,50vw_-_2rem))]">
      <div className="flex items-center justify-between">
        <h1 className="text-title font-display text-fg">{t.title}</h1>
        <div className="flex items-center gap-2">
          <ThemeToggle className="min-h-11 border-border text-small text-fg" />
          <button type="button" onClick={toggle} className="min-h-11 rounded-md border border-border px-3 text-small text-fg">{t.switchTo}</button>
        </div>
      </div>
      <div role="status" className="sr-only">{announcement(snap, lang)}</div>
      {body}
    </div>
  );
}

/**
 * The public view of a running auction: the player, then the clubs and the latest bids.
 * On a projector (1920 px and up) the numerals scale up and the clubs and bids stay side by
 * side, in larger type.
 */
export function LiveLayout({ snap, serverNow, lang }: { snap: Snapshot; serverNow: () => number; lang: Lang }) {
  const lot = currentLot(snap);
  const [starred] = useShortlist(snap.auction.id, snap.auction.status);
  return (
    <>
      <LotCard snap={snap} serverNow={serverNow} lang={lang} showCountdownOnPhone projector
        starred={!!lot && starred.includes(lot.player_id)} />
      {/* Phone and tablet: a sideways row under the player. From lg it sits beside the clubs instead. */}
      <NextUp snap={snap} lang={lang} layout="row" className="lg:hidden" />
      <AuctionPartnerBar lang={lang} />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr] min-[1920px]:gap-6 min-[1920px]:[&_ol]:text-body min-[1920px]:[&_table]:text-body">
        <ClubSquads snap={snap} highlight={lot?.top_team_id ?? undefined} lang={lang} />
        <div className="flex min-w-0 flex-col gap-4 min-[1920px]:gap-6">
          <NextUp snap={snap} lang={lang} layout="list" className="hidden lg:block" />
          <BidHistory snap={snap} lang={lang} />
          <SalesFeed snap={snap} lang={lang} />
        </div>
      </div>
      <ProjectorPartner lang={lang} />
      <PoolBrowser snap={snap} lang={lang} />
    </>
  );
}
