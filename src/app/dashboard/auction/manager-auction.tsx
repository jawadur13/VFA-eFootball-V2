"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "@/features/auction-live/client/load";
import { useAuction } from "@/features/auction-live/client/use-auction";
import { L, useLiveLang, type Lang } from "@/features/auction-live/lib/i18n";
import { announcement } from "@/features/auction-live/lib/announce";
import type { Snapshot } from "@/features/auction-live/lib/snapshot";
import { LotCard } from "@/features/auction-live/components/LotCard";
import { BidPanel } from "@/features/auction-live/components/BidPanel";
import { ClubSquads } from "@/features/auction-live/components/ClubSquads";
import { UpcomingSkeleton, UpcomingView } from "@/features/auction-live/components/UpcomingView";
import { PoolBrowser } from "@/features/auction-live/components/PoolBrowser";
import { NextUp } from "@/features/auction-live/components/NextUp";
import { SalesFeed } from "@/features/auction-live/components/SalesFeed";
import { ThemeToggle } from "@/components/public/theme-toggle";
import { useShortlist } from "@/features/auction-live/client/use-shortlist";
import { currentLot } from "@/features/auction-live/lib/snapshot";

function Failure({ message, lang, onRetry }: { message: string; lang: Lang; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-bg-elev p-4">
      <p className="text-body text-danger">{message}</p>
      <button type="button" onClick={onRetry} className="min-h-11 rounded-xl bg-bg-hover px-4 text-body text-fg">{L[lang].retry}</button>
    </div>
  );
}

export function ManagerAuction({ teamId }: { teamId: string }) {
  const [lang, toggle] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  const [lookupError, setLookupError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let dead = false;
    findOpenAuction().then(
      (v) => { if (!dead) setId(v); },
      () => { if (!dead) setLookupError(true); },
    );
    return () => { dead = true; };
  }, [attempt]);
  const { snap, serverNow, error, reload } = useAuction(id ?? null, { kind: "manager" });
  const t = L[lang];

  const header = (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-title font-display text-fg">{t.title}</h1>
        <div className="flex items-center gap-2">
          <ThemeToggle className="min-h-11 border-border text-small text-fg" />
          <button type="button" onClick={toggle} className="min-h-11 rounded-md border border-border px-3 text-small text-fg">{t.switchTo}</button>
        </div>
      </div>
      <div role="status" className="sr-only">{announcement(snap, lang)}</div>
    </>
  );
  const root = "flex flex-col gap-4";

  if (lookupError) {
    return (
      <div lang={lang} className={root}>
        {header}
        <Failure message={t.loadError} lang={lang} onRetry={() => { setLookupError(false); setId(undefined); setAttempt((a) => a + 1); }} />
      </div>
    );
  }
  if (id === null) {
    return (
      <div lang={lang} className={root}>
        {header}
        <p className="text-body text-fg-muted">{t.noAuction}</p>
      </div>
    );
  }
  if (!snap) {
    return (
      <div lang={lang} className={root}>
        {header}
        {error ? <Failure message={t.loadError} lang={lang} onRetry={reload} /> : <UpcomingSkeleton lang={lang} />}
      </div>
    );
  }
  if (snap.auction.status === "setup") {
    return (
      <div lang={lang} className={root}>
        {header}
        {error ? <p role="status" className="text-small text-warning">{t.refreshFailed}</p> : null}
        <UpcomingView snap={snap} lang={lang} highlight={teamId} />
      </div>
    );
  }
  return (
    <div lang={lang} className={root}>
      {header}
      {error ? <p role="status" className="text-small text-warning">{t.refreshFailed}</p> : null}
      <ManagerLive snap={snap} serverNow={serverNow} teamId={teamId} lang={lang} />
    </div>
  );
}

/**
 * The live auction for one club.
 * Phone: one column; the wrappers dissolve (display: contents) so BidPanel's sticky bar is a
 * direct child of this column and pins to the bottom of the screen.
 * Landscape phone: lot and the bid card side by side, the bar full width, clubs folded away.
 * Tablet and up (`wide`): lot and bid on the left, clubs on the right (at least 23rem, so the whole table fits).
 */
export function ManagerLive({ snap, serverNow, teamId, lang }: {
  snap: Snapshot; serverNow: () => number; teamId: string; lang: Lang;
}) {
  const lot = currentLot(snap);
  const [starred] = useShortlist(snap.auction.id, snap.auction.status);
  return (
    <div className="flex flex-col gap-4 wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(23rem,1fr)] wide:items-start lg:wide:grid-cols-[minmax(0,3fr)_minmax(23rem,2fr)] phone:short:grid phone:short:grid-cols-2 phone:short:gap-3">
      <div className="flex min-w-0 flex-col gap-4 phone:contents">
        <LotCard snap={snap} serverNow={serverNow} lang={lang} starred={!!lot && starred.includes(lot.player_id)} />
        <BidPanel snap={snap} teamId={teamId} lang={lang} serverNow={serverNow} />
      </div>
      {/* Next up comes after the bid bar on a phone, so it never pushes the bar down. */}
      <div className="flex min-w-0 flex-col gap-4 phone:short:hidden">
        <NextUp snap={snap} lang={lang} layout="row" className="wide:hidden" />
        <NextUp snap={snap} lang={lang} layout="list" className="phone:hidden" />
        <ClubSquads snap={snap} highlight={teamId} mine={teamId} lang={lang} />
        <SalesFeed snap={snap} lang={lang} />
      </div>
      <details className="hidden phone:short:col-span-2 phone:short:block">
        <summary className="flex min-h-11 cursor-pointer items-center text-body font-medium text-fg">{L[lang].clubs}</summary>
        <ClubSquads snap={snap} highlight={teamId} mine={teamId} lang={lang} />
      </details>
      {/* The pool and the shortlist, under everything (and so never between the player and the bid bar). */}
      <div className="flex min-w-0 flex-col gap-4 wide:col-span-2 phone:short:col-span-2">
        <NextUp snap={snap} lang={lang} layout="row" className="hidden phone:short:block" />
        {/* While the auction runs the long pool starts folded, so the player and the bid bar stay in reach. */}
        <PoolBrowser snap={snap} lang={lang}
          collapsePool={snap.auction.status === "live" || snap.auction.status === "paused"} />
      </div>
    </div>
  );
}