"use client";

import Link from "next/link";
import { ChevronRight, Gavel } from "lucide-react";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { AUCTION_PROMO } from "@/features/auction/promo";

/** The statuses the tab bar counts as open (tab-bar.tsx). */
const OPEN = new Set(["setup", "live", "paused"]);

/**
 * "Auction — bid now", for a signed-in manager on the More screen while an
 * auction is open: straight to their bidding screen, two taps from launch.
 * Styled as the screen's other rows (more-screen.tsx); a client component
 * because whether an auction is open is live data.
 */
export function AuctionBidRow() {
  const { status } = useOpenAuction();
  if (!AUCTION_PROMO || status === null || !OPEN.has(status)) return null;
  return (
    <li>
      <Link
        href="/dashboard/auction"
        className="flex min-h-14 items-center gap-3 px-4 py-2 text-body text-fg transition-colors hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-bg-raised text-gold">
          <Gavel className="size-[18px]" aria-hidden="true" />
          {/* The same dot as the tab bar's Auction tab, for the same span of time. */}
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-danger ring-2 ring-bg-elev"
          />
        </span>
        <span className="min-w-0 flex-1 truncate">
          Auction — bid now<span className="sr-only"> (open now)</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-fg-subtle" aria-hidden="true" />
      </Link>
    </li>
  );
}
