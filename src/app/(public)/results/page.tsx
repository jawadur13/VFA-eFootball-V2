import { getCurrentSeason } from "@/server/public/seasons";
import { getResults } from "@/server/public/matches";
import { MatchList } from "@/components/public/match-list";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = { title: "Results — VFA" };

export default async function ResultsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const results = await getResults(season.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Results</h1>
        <p className="text-fg-muted">
          Completed matches across all competitions — {season.name}.
        </p>
      </div>
      <MatchList matches={results} empty="No results recorded yet." />
    </div>
  );
}
