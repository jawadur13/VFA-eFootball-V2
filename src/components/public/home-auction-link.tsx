"use client";

import Link from "next/link";
import { Gavel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOpenAuction } from "@/features/auction-live/client/use-open-auction";
import { AUCTION_LIVE_HREF, AUCTION_PROMO } from "@/features/auction/promo";
import { auctionStrip } from "@/components/web-shell/nav-model";
import { cn } from "@/lib/utils";

/**
 * The home hero's lead action between seasons: "S09 Auction · Starting soon",
 * "Auction LIVE", or just "S09 Auction" until the status is known (the same
 * words as the strip under the header, from the same function). Once the
 * auction is over or there is none, it disappears and the archive stands alone.
 */
export function HomeAuctionLink({ className }: { className?: string }) {
  const { status, known } = useOpenAuction();
  const strip = auctionStrip({ known, status }, AUCTION_PROMO);
  // A fixed-height slot: the status arrives after hydration, and the actions
  // beside the button must not jump when it does.
  return (
    <span className="inline-flex min-h-11 items-center">
      {strip ? (
        <Button
          asChild
          className={cn(
            "h-11 min-w-64 gap-2 px-5",
            strip.tone === "live" && "bg-danger text-bg hover:bg-danger/90",
            className,
          )}
        >
          <Link href={AUCTION_LIVE_HREF}>
            <Gavel className="size-4" aria-hidden="true" />
            {strip.label}
          </Link>
        </Button>
      ) : null}
    </span>
  );
}
