import { CalendarClock } from "lucide-react";
import { EmptyState } from "@/components/public/empty-state";
import { PageContainer, type PageKind } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { listSeasons } from "@/server/public/seasons";
import { AUCTION_LIVE_HREF, AUCTION_SEASON } from "@/features/auction/promo";
import {
  auctionSeasonNumber,
  offSeasonBody,
  offSeasonRoute,
  type OffSeasonRoute,
} from "@/lib/off-season";

/**
 * What a season page renders between seasons (spec E1): its own title, where
 * the season that just finished keeps this page's content, and the way to the
 * auction. Everything comes from the cached season list the footer already
 * reads, so it renders on the server with the page.
 */
export async function OffSeason({
  route,
  kind = "data",
}: {
  route: OffSeasonRoute;
  kind?: PageKind;
}) {
  const seasons = await listSeasons();
  // Newest first. "Finished" means closed: an upcoming season has nothing yet.
  const latest = seasons.find((season) => season.status === "completed") ?? null;
  const upcoming = seasons.find((season) => season.status === "upcoming") ?? null;
  const { title, archiveHref } = offSeasonRoute(route, latest?.slug ?? null);
  // The season the auction button names, so the two never disagree.
  const next = auctionSeasonNumber(AUCTION_SEASON) ?? upcoming?.number ?? null;

  return (
    <PageContainer kind={kind}>
      <div className="flex flex-col gap-6">
        <PageHeader title={title} />
        <EmptyState
          icon={CalendarClock}
          title="Between seasons"
          action={{
            href: archiveHref,
            label: latest ? `${latest.name} archive` : "Season archive",
          }}
          secondary={{ href: AUCTION_LIVE_HREF, label: `${AUCTION_SEASON} auction` }}
        >
          {offSeasonBody(latest?.number ?? null, next)}
        </EmptyState>
      </div>
    </PageContainer>
  );
}
