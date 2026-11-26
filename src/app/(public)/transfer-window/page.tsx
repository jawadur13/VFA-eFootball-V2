import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { TransferWindowView } from "@/features/transfer-window/components/TransferWindowView";

export const metadata: Metadata = {
  title: "Season 09 transfer window",
  description:
    "The VFA Season 09 pre-season transfer window: player swaps and direct buys, management fees, the 24-player minimum, how a deal becomes official, and the deadline.",
};

export default function TransferWindowPage() {
  return (
    <PageContainer kind="data">
      <TransferWindowView />
    </PageContainer>
  );
}
