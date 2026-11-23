import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { LiveView } from "@/features/auction-live/components/LiveView";

export const metadata: Metadata = {
  title: "Season 09 auction — live",
  description: "Watch the VFA Season 09 player auction live: every bid, every club's budget.",
};

export default function AuctionLivePage() {
  return (
    <PageContainer kind="dashboard">
      <div className="flex justify-end pt-4">
        <Link
          href="/auction/recap"
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-body text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <BarChart3 className="size-4" aria-hidden="true" />
          Auction recap <span aria-hidden="true">→</span>
        </Link>
      </div>
      <LiveView />
    </PageContainer>
  );
}
