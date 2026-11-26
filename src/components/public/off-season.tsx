import { CalendarClock } from "lucide-react";
import { EmptyState } from "@/components/public/empty-state";
import { PageContainer, type PageKind } from "@/components/ui/page-container";
import { OffSeasonLine, SeasonTr, Tr } from "@/components/public/tr";
import { PageHeader } from "@/components/ui/page-header";
import { listSeasons } from "@/server/public/seasons";
import { AUCTION_SEASON } from "@/features/auction/promo";
import { auctionSeasonNumber, offSeasonRoute, type OffSeasonRoute } from "@/lib/off-season";
import { SeasonPartnerLine } from "@/components/sponsor/partner";
import { offSeasonPartnerShown } from "@/lib/sponsor";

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
        <PageHeader
          title={<Tr en={title} />}
          // Only when the season coming next is the sponsored one (lib/sponsor.ts).
          description={
            next !== null && offSeasonPartnerShown(next) ? <SeasonPartnerLine n={next} /> : undefined
          }
        />
        <EmptyState
          icon={CalendarClock}
          title={<Tr en="Between seasons" />}
          action={{
            href: archiveHref,
            label: latest ? (
              <SeasonTr plain={`${latest.name} archive`} pattern="{season} archive" n={latest.number} />
            ) : (
              <Tr en="Season archive" />
            ),
          }}
          secondary={{
            href: "/transfer-window",
            label:
              next === null ? (
                `${AUCTION_SEASON} transfer window`
              ) : (
                <SeasonTr plain={`${AUCTION_SEASON} transfer window`} pattern="{season} transfer window" n={next} />
              ),
          }}
        >
          <OffSeasonLine finished={latest?.number ?? null} next={next} />
        </EmptyState>
      </div>
    </PageContainer>
  );
}
