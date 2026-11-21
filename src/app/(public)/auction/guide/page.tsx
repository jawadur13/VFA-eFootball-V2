import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { AuctionGuide } from "@/features/auction/guide";

export const metadata: Metadata = {
  title: "How to join the Season 09 auction",
  description:
    "Season 09 auction, Sunday 22 November, 9:00 PM Bangladesh time: how managers get to their bidding page and how everyone can watch live. Steps and a demo video, in English and বাংলা.",
};

export default function AuctionGuidePage() {
  return (
    <PageContainer kind="data">
      <AuctionGuide />
    </PageContainer>
  );
}
