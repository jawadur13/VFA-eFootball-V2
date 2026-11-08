import type { Metadata } from "next";
import { PageContainer } from "@/components/ui/page-container";
import { AuctionExplainer } from "@/features/auction/AuctionExplainer";

/*
  Season 09 auction explainer — a temporary page. Everything it uses lives in
  src/features/auction; see the README there for how to take it out.

  Bangla's face, Hind Siliguri, is loaded by the root layout for the whole site.
*/

export const metadata: Metadata = {
  title: "Season 09 auction rules",
  description:
    "Virtual Football Alliance Season 09 player auction: 100 CR, 24 players, one protected budget. Learn the rules and try the simulator.",
};

export default function AuctionRulePage() {
  return <PageContainer kind="data"><AuctionExplainer /></PageContainer>;
}
