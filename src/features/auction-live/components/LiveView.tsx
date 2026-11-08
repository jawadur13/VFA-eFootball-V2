"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "../client/load";
import { useAuction } from "../client/use-auction";
import { L, useLiveLang } from "../lib/i18n";
import { LotCard } from "./LotCard";
import { ClubTable } from "./ClubTable";
import { BidHistory } from "./BidHistory";

export function LiveView() {
  const [lang, toggle] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => { findOpenAuction().then(setId, () => setId(null)); }, []);
  // Viewers spread their ticks over 1.5 s so a crowd doesn't arrive at once.
  const { snap, serverNow } = useAuction(id ?? null, { tickJitterMs: 1500 });
  const t = L[lang];
  return (
    <div lang={lang} className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title font-display text-fg">Season 09 Auction</h1>
        <button type="button" onClick={toggle} className="min-h-11 rounded-md border border-border px-3 text-small text-fg">{t.switchTo}</button>
      </div>
      {id === null ? <p className="text-body text-fg-muted">{t.noAuction}</p> : !snap ? <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" /> : (
        <>
          <LotCard snap={snap} serverNow={serverNow} lang={lang} />
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <ClubTable clubs={snap.clubs} lang={lang} />
            <BidHistory snap={snap} lang={lang} />
          </div>
        </>
      )}
    </div>
  );
}
