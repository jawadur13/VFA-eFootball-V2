import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/public/list-skeleton";
import { getCurrentSeason } from "@/server/public/seasons";
import { getFixtures } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { OffSeason } from "@/components/public/off-season";
import { Pagination, parsePage } from "@/components/public/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { listCompetitions } from "@/server/public/competitions";
import { matchesText } from "@/lib/filter";
import { possibleClubs } from "@/lib/slot-source";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Fixtures" };

/** A season can run to hundreds of matches; a page is 40 of them. */
const PER_PAGE = 40;

/**
 * The header prerenders; only the part that reads `?q=` / `?page=` waits for
 * the request (Cache Components: awaiting searchParams makes everything below
 * it request-time, so it lives in its own Suspense boundary).
 */
export async function FixturesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; competition?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <OffSeason route="fixtures" />;
  }

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Fixtures"
          description={<>Upcoming matches across all competitions — {season.name}.</>}
        />
        <Suspense fallback={<ListSkeleton />}>
          <FixtureList seasonId={season.id} searchParams={searchParams} />
        </Suspense>
      </div>
    </PageContainer>
  );
}

async function FixtureList({
  seasonId,
  searchParams,
}: {
  seasonId: string;
  searchParams: Promise<{ page?: string; q?: string; competition?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);

  // Fetched whole, filtered, then paged — see the note on the results page.
  const [all, competitions] = await Promise.all([
    getFixtures(seasonId),
    listCompetitions(seasonId),
  ]);

  const q = (params.q ?? "").trim();
  const matches = all.filter((match) => {
    if (params.competition && match.competitionCode !== params.competition) return false;
    return matchesText([match.homeName, match.awayName, ...possibleClubs(match)], q);
  });

  const fixtures = matches.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const hasMore = matches.length > page * PER_PAGE;

  return (
    <div className="flex flex-col gap-6">
      <FilterBar params={["q", "competition"]} search={<SearchInput placeholder="Search by club" />}>
        <FilterSelect
          param="competition"
          allLabel="All competitions"
          label="Competition"
          options={competitions.map((competition) => ({
            value: competition.code,
            label: competition.name,
          }))}
        />
      </FilterBar>

      <MatchList
        matches={fixtures}
        noMatches={
          q && all.length > 0 && matches.length === 0 ? (
            <SearchNoMatches query={q} noun="matches" filtered={Boolean(params.competition)} />
          ) : undefined
        }
        empty={
          params.competition ? (
            "No fixture matches those filters."
          ) : (
            <>
              No fixtures published yet — they appear here once a match is assigned to a
              Gameweek.{" "}
              <Link href="/results" className="text-accent-blue hover:underline">
                The results so far
              </Link>{" "}
              are worth a look meanwhile.
            </>
          )
        }
      />
      <Pagination
        basePath="/fixtures"
        page={page}
        hasMore={hasMore}
        params={{ q: q || undefined, competition: params.competition }}
      />
    </div>
  );
}
