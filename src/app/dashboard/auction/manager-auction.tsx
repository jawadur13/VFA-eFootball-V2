"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "@/features/auction-live/client/load";
import { useAuction } from "@/features/auction-live/client/use-auction";
import { L, useLiveLang } from "@/features/auction-live/lib/i18n";
import { announcement } from "@/features/auction-live/lib/announce";
import { LotCard } from "@/features/auction-live/components/LotCard";
import { BidPanel } from "@/features/auction-live/components/BidPanel";
import { ClubTable } from "@/features/auction-live/components/ClubTable";
import { UpcomingView } from "@/features/auction-live/components/UpcomingView";

function Failure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-bg-elev p-4">
      <p className="text-body text-danger">{message}</p>
      <button type="button" onClick={onRetry} className="min-h-11 rounded-xl bg-bg-hover px-4 text-body text-fg">Retry</button>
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
  const { snap, serverNow, error, reload } = useAuction(id ?? null);

  const header = (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-title font-display text-fg">{L[lang].title}</h1>
        <button type="button" onClick={toggle} className="min-h-11 rounded-md border border-border px-3 text-small text-fg">{L[lang].switchTo}</button>
      </div>
      <div role="status" className="sr-only">{announcement(snap, lang)}</div>
    </>
  );

  if (lookupError) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Failure message={L[lang].loadError} onRetry={() => { setLookupError(false); setId(undefined); setAttempt((a) => a + 1); }} />
      </div>
    );
  }
  if (id === null) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <p className="text-body text-fg-muted">{L[lang].noAuction}</p>
      </div>
    );
  }
  if (!snap) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        {error ? <Failure message={error} onRetry={reload} /> : <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />}
      </div>
    );
  }
  if (snap.auction.status === "setup") {
    return (
      <div className="flex flex-col gap-4">
        {header}
        {error ? <p role="status" className="text-small text-warning">{error}</p> : null}
        <UpcomingView snap={snap} lang={lang} highlight={teamId} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {header}
      {error ? <p role="status" className="text-small text-warning">{error}</p> : null}
      <LotCard snap={snap} serverNow={serverNow} lang={lang} />
      <BidPanel snap={snap} teamId={teamId} lang={lang} serverNow={serverNow} />
      <ClubTable clubs={snap.clubs} highlight={teamId} lang={lang} />
    </div>
  );
}
