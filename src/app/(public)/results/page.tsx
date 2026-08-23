import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { getResults } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { EmptyState } from "@/components/public/empty-state";
import { Pagination, parsePage } from "@/components/public/pagination";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Results — VFA" };

const PER_PAGE = 40;

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const page = parsePage((await searchParams).page);
  const [rows, seasons] = await Promise.all([
    // One more than we show, so "is there a next page" needs no second query.
    getResults(season.id, PER_PAGE + 1, (page - 1) * PER_PAGE),
    listSwitchableSeasons(),
  ]);
  const results = rows.slice(0, PER_PAGE);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Results"
        description={<>Completed matches across all competitions — {season.name}.</>}
        action={
          <SeasonSwitcher seasons={seasons} current={season.slug} section="results" />
        }
      />
      <MatchList matches={results} empty="No results recorded yet." />
      <Pagination basePath="/results" page={page} hasMore={rows.length > PER_PAGE} />
    </div>
  );
}
