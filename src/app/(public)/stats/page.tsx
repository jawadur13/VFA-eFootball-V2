import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { PageContainer } from "@/components/ui/page-container";
import { StatsView } from "@/components/public/season/stats-view";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { EmptyState } from "@/components/public/empty-state";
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
    return <PageContainer kind="data"><EmptyState>No season is running yet.</EmptyState></PageContainer>;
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

        <StatsView seasonId={season.id} params={params} />
      </div>
    </PageContainer>
  );
}
