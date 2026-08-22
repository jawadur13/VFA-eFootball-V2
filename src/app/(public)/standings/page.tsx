import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { StandingsView } from "@/components/public/season/standings-view";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = { title: "Standings — VFA" };

export default async function StandingsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const seasons = await listSwitchableSeasons();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-fg">Standings</h1>
          <p className="text-fg-muted">League and group tables — {season.name}.</p>
        </div>
        <SeasonSwitcher seasons={seasons} current={season.slug} section="standings" />
      </div>

      <StandingsView seasonId={season.id} basePath="" />
    </div>
  );
}
