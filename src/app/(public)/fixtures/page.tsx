import { getCurrentSeason } from "@/server/public/seasons";
import { getFixtures } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = { title: "Fixtures — VFA" };

export default async function FixturesPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const fixtures = await getFixtures(season.id);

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
    </div>
  );
}
