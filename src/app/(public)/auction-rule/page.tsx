import type { Metadata } from "next";
import { Hind_Siliguri } from "next/font/google";
import { AuctionExplainer } from "@/features/auction/AuctionExplainer";

/*
  Season 09 auction explainer — a temporary page. Everything it uses lives in
  src/features/auction; see the README there for how to take it out.

  Bangla needs its own face. Inter and Sora come from the root layout; Hind
  Siliguri is loaded here only, and sits behind them in the font stack so Latin
  text keeps the site's fonts and Bangla falls through to it.
*/
const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Season 09 auction rules",
  description:
    "Virtual Football Alliance Season 09 player auction: 100 CR, 24 players, one protected budget. Learn the rules and try the simulator.",
};

export default function AuctionRulePage() {
  return <AuctionExplainer fontClassName={hindSiliguri.variable} />;
}
