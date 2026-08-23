import { getCurrentSeason } from "@/server/public/seasons";
import { getFixtures } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { EmptyState } from "@/components/public/empty-state";
import { Pagination, parsePage } from "@/components/public/pagination";

export const metadata = { title: "Fixtures — VFA" };

/** A season can run to hundreds of matches; a page is 40 of them. */
const PER_PAGE = 40;

export default async function FixturesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const page = parsePage((await searchParams).page);
  // One more than we show, so "is there a next page" needs no second query.
  const rows = await getFixtures(season.id, PER_PAGE + 1, (page - 1) * PER_PAGE);
  const fixtures = rows.slice(0, PER_PAGE);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Fixtures</h1>
        <p className="text-fg-muted">
          Upcoming matches across all competitions — {season.name}.
        </p>
      </div>
      <MatchList
        matches={fixtures}
        empty="No fixtures published yet. Matches appear here once they are assigned to a Gameweek."
      />
      <Pagination basePath="/fixtures" page={page} hasMore={rows.length > PER_PAGE} />
    </div>
  );
}
