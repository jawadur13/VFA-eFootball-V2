"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "@/features/auction-live/client/load";
import { useAuction } from "@/features/auction-live/client/use-auction";
import { useLiveLang } from "@/features/auction-live/lib/i18n";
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
  const [lang] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let dead = false;
    findOpenAuction().then(
      (v) => { if (!dead) setId(v); },
      (e: Error) => { if (!dead) setLookupError(e.message || "Could not look up the auction."); },
    );
    return () => { dead = true; };
  }, [attempt]);
  const { snap, serverNow, error, reload } = useAuction(id ?? null);

  if (lookupError) {
    return <Failure message={lookupError} onRetry={() => { setLookupError(null); setId(undefined); setAttempt((a) => a + 1); }} />;
  }
  if (id === null) return <p className="text-body text-fg-muted">There is no auction right now.</p>;
  if (!snap) {
    return error ? <Failure message={error} onRetry={reload} /> : <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />;
  }
  if (snap.auction.status === "setup") {
    return (
      <div className="flex flex-col gap-4">
        {error ? <p role="status" className="text-small text-warning">{error}</p> : null}
        <UpcomingView snap={snap} lang={lang} highlight={teamId} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {error ? <p role="status" className="text-small text-warning">{error}</p> : null}
      <LotCard snap={snap} serverNow={serverNow} lang={lang} />
      <BidPanel snap={snap} teamId={teamId} lang={lang} serverNow={serverNow} />
      <ClubTable clubs={snap.clubs} highlight={teamId} lang={lang} />
    </div>
  );
}
