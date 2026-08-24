import Link from "next/link";
import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { getResults } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { EmptyState } from "@/components/public/empty-state";
import { Pagination, parsePage } from "@/components/public/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { listCompetitions } from "@/server/public/competitions";
import { matchesText } from "@/lib/filter";

export const metadata = { title: "Results — VFA" };

const PER_PAGE = 40;

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; competition?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const params = await searchParams;
  const page = parsePage(params.page);

  /*
    The whole season is fetched, then filtered, then paged — in that order.
    Paging first and filtering the page would filter forty rows out of two
    hundred, so page 2 of a search would be a search of page 2.

    It stays one cache entry per season rather than one per search term,
    because the filtering happens here rather than in the cached fetch.
  */
  const [all, seasons, competitions] = await Promise.all([
    getResults(season.id),
    listSwitchableSeasons(),
    listCompetitions(season.id),
  ]);

  const q = (params.q ?? "").trim();
  const matches = all.filter((match) => {
    if (params.competition && match.competitionCode !== params.competition) return false;
    return matchesText([match.homeName, match.awayName], q);
  });

  const results = matches.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const hasMore = matches.length > page * PER_PAGE;
  const filtered = Boolean(q || params.competition);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Results"
        description={<>Completed matches across all competitions — {season.name}.</>}
        action={
          <SeasonSwitcher seasons={seasons} current={season.slug} section="results" />
        }
      />
      <FilterBar params={["q", "competition"]}>
        <SearchInput placeholder="Search by club" />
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
        matches={results}
        empty={
          filtered ? (
            "No result matches that. Try a shorter search, or clear the filters."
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
        hasMore={hasMore}
        params={{ q: q || undefined, competition: params.competition }}
      />
    </div>
  );
}
