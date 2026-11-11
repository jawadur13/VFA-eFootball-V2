import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { PageContainer } from "@/components/ui/page-container";
import { StatsView } from "@/components/public/season/stats-view";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { OffSeason } from "@/components/public/off-season";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Stats" };

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{
    competition?: string;
    metric?: string;
    team?: string;
  }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <OffSeason route="stats" />;
  }

  const [params, seasons] = await Promise.all([searchParams, listSwitchableSeasons()]);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Statistics"
          description={
            <>
              Top scorers, assisters and goal involvement — {season.name}, per competition
              or combined.
            </>
          }
          action={
            <SeasonSwitcher seasons={seasons} current={season.slug} section="stats" />
          }
        />

        <StatsView seasonId={season.id} memoryId="stats" params={params} />
      </div>
    </PageContainer>
  );
}
