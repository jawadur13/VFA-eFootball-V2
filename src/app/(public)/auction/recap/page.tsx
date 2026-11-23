import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { EmptyState } from "@/components/public/empty-state";
import { getAuctionRecap } from "@/server/public/auction-recap";
import { RecapView } from "@/features/auction-recap/components/RecapView";

export const metadata: Metadata = {
  title: "Season 09 auction recap",
  description:
    "The VFA Season 09 player auction in numbers: the biggest buys, the top three at every position, the bidding wars and every club's squad.",
};

export default async function AuctionRecapPage() {
  const data = await getAuctionRecap();
  return (
    <PageContainer kind="data">
      {data && data.recap.totals.sold > 0 ? (
        <RecapView data={data} />
      ) : (
        <div className="py-8">
          <EmptyState title="No auction recap yet">The recap appears here once the auction has sold its first players.</EmptyState>
        </div>
      )}
    </PageContainer>
  );
}
