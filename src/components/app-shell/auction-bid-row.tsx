"use client";

import Link from "next/link";
import { ChevronRight, Gavel } from "lucide-react";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { AUCTION_PROMO } from "@/features/auction/promo";

/**
 * The manager's auction row on the More screen, while an auction is open:
 * straight to their bidding screen, two taps from launch. Styled as the
 * screen's other rows (more-screen.tsx); a client component because whether
 * an auction is open is live data.
 *
 * Worded like the dashboard nav, which marks the auction only once it runs:
 * "starting soon" during setup, "bid now" with the live dot while it is live
 * or paused.
 */
export function AuctionBidRow() {
  const { status } = useOpenAuction();
  if (!AUCTION_PROMO || (status !== "setup" && status !== "live" && status !== "paused")) {
    return null;
  }
  const running = status !== "setup";
  return (
    <li>
      <Link
        href="/dashboard/auction"
        className="flex min-h-14 items-center gap-3 px-4 py-2 text-body text-fg transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-gold">
          <Gavel className="size-[18px]" aria-hidden="true" />
          {running ? (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-danger ring-2 ring-bg-elev"
            />
          ) : null}
        </span>
        <span className="min-w-0 flex-1 truncate">
          {running ? (
            <>
              Auction — bid now<span className="sr-only"> (live)</span>
            </>
          ) : (
            "Auction — starting soon"
          )}
        </span>
        <ChevronRight className="size-5 shrink-0 text-fg-subtle" aria-hidden="true" />
      </Link>
    </li>
  );
}
