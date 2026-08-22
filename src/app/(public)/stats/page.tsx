import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { StatsView } from "@/components/public/season/stats-view";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = { title: "Stats — VFA" };

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ competition?: string; metric?: string; team?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const [params, seasons] = await Promise.all([searchParams, listSwitchableSeasons()]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-fg">Statistics</h1>
          <p className="text-fg-muted">
            Top scorers, assisters and goal involvement — {season.name}, per
            competition or combined.
          </p>
        </div>
        <SeasonSwitcher seasons={seasons} current={season.slug} section="stats" />
      </div>

      <StatsView seasonId={season.id} basePath="" params={params} />
    </div>
  );
}
