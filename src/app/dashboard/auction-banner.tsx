"use client";

import Link from "next/link";
import { PlayCircle } from "lucide-react";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { AUCTION_GUIDE_HREF, AUCTION_PROMO } from "@/features/auction/promo";
import { hasStarted, startText, startsIn } from "@/features/auction/lib/start";
import { useNow } from "@/features/auction/hooks/use-now";

const COPY = {
  live: "The auction is live — bid now",
  paused: "Auction paused — back soon",
  setup: "Auction starting soon — see the pool and your budget",
} as const;

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue";

/**
 * The auction, said at the top of a manager's dashboard while it is open:
 * one tap to the bidding page. Before the start it also says when (Sunday
 * 22 November, 9:00 PM) with a countdown, and links the how-to guide.
 */
export function AuctionBanner() {
  const { status } = useOpenAuction();
  const now = useNow();
  if (!AUCTION_PROMO || (status !== "live" && status !== "paused" && status !== "setup")) return null;

  const ahead = status === "setup" && (now === null || !hasStarted(now));
  const countdown = ahead && now !== null ? startsIn(now, "en") : null;

  // gold: auction = money
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-bg-elev px-4 py-3 shadow-e1">
      <Link
        href="/dashboard/auction"
        className={`flex min-h-11 items-center gap-3 rounded-lg text-body font-medium text-gold hover:underline ${FOCUS}`}
      >
        {status === "live" ? <span className="size-2 shrink-0 rounded-full bg-danger" aria-hidden /> : null}
        <span>{ahead ? `Auction: ${startText("en")} — open your auction page` : COPY[status]}</span>
      </Link>
      {ahead ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
          {countdown ? <span className="tabular-nums">Starts {countdown} (Bangladesh time)</span> : null}
          <Link href={AUCTION_GUIDE_HREF} className={`inline-flex min-h-11 items-center gap-1 rounded-md text-accent-blue hover:underline ${FOCUS}`}>
            <PlayCircle className="size-4" aria-hidden="true" /> How to bid (guide and video)
          </Link>
        </p>
      ) : null}
    </div>
  );
}
