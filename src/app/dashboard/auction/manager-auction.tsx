"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "@/features/auction-live/client/load";
import { useAuction } from "@/features/auction-live/client/use-auction";
import { useLiveLang } from "@/features/auction-live/lib/i18n";
import { LotCard } from "@/features/auction-live/components/LotCard";
import { BidPanel } from "@/features/auction-live/components/BidPanel";
import { ClubTable } from "@/features/auction-live/components/ClubTable";

export function ManagerAuction({ teamId }: { teamId: string }) {
  const [lang] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => { findOpenAuction().then(setId, () => setId(null)); }, []);
  const { snap, serverNow, error } = useAuction(id ?? null);
  if (id === null) return <p className="text-body text-fg-muted">There is no auction right now.</p>;
  if (!snap) return <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />;
  return (
    <div className="flex flex-col gap-4">
      {error ? <p role="status" className="text-small text-warning">{error}</p> : null}
      <LotCard snap={snap} serverNow={serverNow} lang={lang} />
      <BidPanel snap={snap} teamId={teamId} lang={lang} serverNow={serverNow} />
      <ClubTable clubs={snap.clubs} highlight={teamId} lang={lang} />
    </div>
  );
}
