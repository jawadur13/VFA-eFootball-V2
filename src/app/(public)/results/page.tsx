import Link from "next/link";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { PageContainer } from "@/components/ui/page-container";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/public/list-skeleton";
import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { getAllResults, getResults } from "@/server/public/matches";
import { listSeasons } from "@/server/public/seasons";
import { MatchList } from "@/components/public/match-list";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { OffSeason } from "@/components/public/off-season";
import { Pagination, parsePage } from "@/components/public/pagination";
import { paginate } from "@/lib/news-list";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { listCompetitions } from "@/server/public/competitions";
import { matchesText } from "@/lib/filter";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Results" };

const PER_PAGE = 40;

type ResultsSearch = Promise<{
  page?: string;
  q?: string;
  competition?: string;
  season?: string;
}>;

/** The header prerenders; the part that reads the search params streams in. */
export default async function ResultsPage({ searchParams }: { searchParams: ResultsSearch }) {
  const season = await getCurrentSeason();
  if (!season) {
    return <OffSeason route="results" />;
  }
  const seasons = await listSwitchableSeasons();

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Results"
          description={<>Completed matches across all competitions.</>}
          action={
            <SeasonSwitcher seasons={seasons} current={season.slug} section="results" />
          }
        />
        <Suspense fallback={<ListSkeleton lead />}>
          <ResultList season={season} searchParams={searchParams} />
        </Suspense>
      </div>
      <FloatingBackToTop />
    </PageContainer>
  );
}

async function ResultList({
  season,
  searchParams,
}: {
  season: NonNullable<Awaited<ReturnType<typeof getCurrentSeason>>>;
  searchParams: ResultsSearch;
}) {
  const params = await searchParams;
  const requested = parsePage(params.page);

  /*
    The whole season is fetched, then filtered, then paged — in that order.
    Paging first and filtering the page would filter forty rows out of two
    hundred, so page 2 of a search would be a search of page 2.

    It stays one cache entry per season rather than one per search term,
    because the filtering happens here rather than in the cached fetch.
  */
  /*
    "All seasons" reaches the archive; a named season reaches that one.

    Both are the whole set before filtering, because the filtering happens
    here and the paging after it — see the note above. Six hundred matches is
    a few hundred kilobytes of rows, fetched once and cached, which is the
    trade for a page that can answer "when did we last beat them".
  */
  const everySeason = params.season === "all";
  const chosen = params.season
    ? (await listSeasons()).find((s) => s.slug === params.season)
    : null;

  const [all, competitions, seasonList] = await Promise.all([
    everySeason ? getAllResults() : getResults(chosen ? chosen.id : season.id),
    listCompetitions(season.id),
    listSeasons(),
  ]);

  const q = (params.q ?? "").trim();
  const matches = all.filter((match) => {
    if (params.competition && match.competitionCode !== params.competition) return false;
    return matchesText([match.homeName, match.awayName], q);
  });

  // Clamped to the last page: "?page=99" shows the last page, never "Page 99
  // of 3" over an empty list.
  const {
    items: results,
    page,
    pageCount: pages,
    hasMore,
  } = paginate(matches, requested, PER_PAGE);
  const filtered = Boolean(q || params.competition || params.season);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-fg-subtle">
        {everySeason ? (
          <>
            Every match VFA has played — {all.length} of them, across{" "}
            {seasonList.length} seasons.
          </>
        ) : (
          <>{chosen?.name ?? season.name}</>
        )}
      </p>
      <FilterBar params={["q", "competition", "season"]} search={<SearchInput placeholder="Search by club" />}>
        <FilterSelect
          param="season"
          allLabel={`${season.name} (current)`}
          label="Season"
          options={[
            { value: "all", label: "All seasons" },
            ...seasonList
              .filter((entry) => entry.slug !== season.slug)
              .map((entry) => ({ value: entry.slug, label: entry.name })),
          ]}
        />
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
        hideGameweek
        jumpChips
        matches={results}
        noMatches={
          q && all.length > 0 && matches.length === 0 ? (
            <SearchNoMatches
              query={q}
              noun="matches"
              filtered={Boolean(params.competition || params.season)}
            />
          ) : undefined
        }
        empty={
          filtered ? (
            "No result matches those filters."
          ) : (
            <>
              No results recorded yet.{" "}
              <Link href="/fixtures" className="text-accent-blue hover:underline">
                See what is coming up
              </Link>
              .
            </>
          )
        }
      />
      <Pagination
        basePath="/results"
        page={page}
        pages={pages}
        hasMore={hasMore}
        params={{
          q: q || undefined,
          competition: params.competition,
          season: params.season,
        }}
      />
    </div>
  );
}
