import { getCurrentSeason } from "@/server/public/seasons";
import { CompetitionsView } from "@/components/public/season/competitions-view";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Competitions — VFA" };

export default async function CompetitionsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Competitions"
        description={<>The four VFA competitions of {season.name}.</>}
      />

      <CompetitionsView seasonId={season.id} basePath="" />
    </div>
  );
}
