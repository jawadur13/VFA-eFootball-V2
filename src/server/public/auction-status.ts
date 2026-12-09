import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { mustMaybe } from "@/server/public/must";
import type { OpenAuctionStatus } from "@/features/auction-live/client/open-auction-status";

/**
 * The newest unconfirmed auction's status, or null when there is none: the
 * same question the header's auction badge asks, answered once per build of
 * the page instead of by every visitor's browser.
 *
 * Tagged `auction`, which every admin auction action except a bid expires
 * (`src/app/admin/auction/actions.ts`), so starting, pausing or finishing an
 * auction rebuilds the pages that show it. While an auction is open the
 * browser still follows it live (`useOpenAuction`).
 */
export async function getOpenAuctionStatus(): Promise<OpenAuctionStatus | null> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.auction);
  const data = mustMaybe(
    await publicClient()
      .from("auctions")
      .select("status")
      .in("status", ["setup", "live", "paused", "finished"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  return (data?.status as OpenAuctionStatus | undefined) ?? null;
}
