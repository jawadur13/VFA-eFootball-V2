import { getCurrentSeason } from "@/server/public/seasons";
import { CompetitionsView } from "@/components/public/season/competitions-view";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = { title: "Competitions — VFA" };

export default async function CompetitionsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Competitions</h1>
        <p className="text-fg-muted">The four VFA competitions of {season.name}.</p>
      </div>

      <CompetitionsView seasonId={season.id} basePath="" />
    </div>
  );
}
