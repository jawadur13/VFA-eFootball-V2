import { getCurrentSeason } from "@/server/public/seasons";
import { PageContainer } from "@/components/ui/page-container";
import { CompetitionsView } from "@/components/public/season/competitions-view";
import { OffSeason } from "@/components/public/off-season";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Competitions" };

export default async function CompetitionsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <OffSeason route="competitions" />;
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
