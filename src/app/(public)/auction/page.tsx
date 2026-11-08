import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { LiveView } from "@/features/auction-live/components/LiveView";

export const metadata: Metadata = {
  title: "Season 09 auction — live",
  description: "Watch the VFA Season 09 player auction live: every bid, every club's budget.",
};

export default function AuctionLivePage() {
  return <PageContainer kind="dashboard"><LiveView /></PageContainer>;
}
