"use client";
import { useCallback, useEffect, useState } from "react";
import { findOpenAuction } from "../client/load";
import { useAuction } from "../client/use-auction";
import { formatCR } from "../lib/engine";
import { lastClosedLot } from "../lib/closed";
import { currentLot, type Snapshot } from "../lib/snapshot";
import { digits, L, soldLine, useLiveLang, type Lang } from "../lib/i18n";
import { LotCard } from "./LotCard";
import { ClubTable } from "./ClubTable";
import { BidHistory } from "./BidHistory";
import { UpcomingView } from "./UpcomingView";

/** Short screen-reader line; changes only on a bid or an outcome, never on the clock tick. */
function announcement(snap: Snapshot | null, lang: Lang): string {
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
  const lot = snap ? currentLot(snap) : null;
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
    body = <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />;
  } else if (snap.auction.status === "setup") {
    body = <UpcomingView snap={snap} lang={lang} />;
  } else {
    body = (
      <>
        {error ? <p role="alert" className="rounded-md bg-bg-elev px-4 py-2 text-small text-warning">{t.refreshFailed}</p> : null}
        <LotCard snap={snap} serverNow={serverNow} lang={lang} />
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <ClubTable clubs={snap.clubs} highlight={lot?.top_team_id ?? undefined} lang={lang} />
          <BidHistory snap={snap} lang={lang} />
        </div>
      </>
    );
  }
  return (
    <div lang={lang} className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title font-display text-fg">{t.title}</h1>
        <button type="button" onClick={toggle} className="min-h-11 rounded-md border border-border px-3 text-small text-fg">{t.switchTo}</button>
      </div>
      <div role="status" className="sr-only">{announcement(snap, lang)}</div>
      {body}
    </div>
  );
}
