import { getCurrentSeason } from "@/server/public/seasons";
import { PageContainer } from "@/components/ui/page-container";
import { CompetitionsView } from "@/components/public/season/competitions-view";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Competitions" };

export default async function CompetitionsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <PageContainer kind="data"><EmptyState>No season is running yet.</EmptyState></PageContainer>;
  }

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Competitions"
          description={<>The four VFA competitions of {season.name}.</>}
        />

        <CompetitionsView seasonId={season.id} basePath="" />
      </div>
    </PageContainer>
  );
}
