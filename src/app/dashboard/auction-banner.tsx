"use client";

import Link from "next/link";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { AUCTION_PROMO } from "@/features/auction/promo";

const COPY = {
  live: "The auction is live — bid now",
  paused: "Auction paused — back soon",
  setup: "Auction starting soon — see the pool and your budget",
} as const;

/** The auction, said at the top of a manager's dashboard while it is open. */
export function AuctionBanner() {
  const { status } = useOpenAuction();
  if (!AUCTION_PROMO || (status !== "live" && status !== "paused" && status !== "setup")) return null;

  // gold: auction = money
  return (
    <Link
      href="/dashboard/auction"
      className="flex min-h-11 items-center gap-3 rounded-2xl bg-bg-elev px-4 py-3 text-body font-medium text-gold shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue"
    >
      {status === "live" ? <span className="size-2 shrink-0 rounded-full bg-danger" aria-hidden /> : null}
      <span>{COPY[status]}</span>
    </Link>
  );
}
