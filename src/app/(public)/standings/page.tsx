import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { PageContainer } from "@/components/ui/page-container";
import { StandingsView } from "@/components/public/season/standings-view";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Standings" };

export default async function StandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; competition?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <PageContainer kind="data"><EmptyState>No season is running yet.</EmptyState></PageContainer>;
  }

  const [params, seasons] = await Promise.all([searchParams, listSwitchableSeasons()]);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Standings"
          description={<>League and group tables — {season.name}.</>}
          action={
            <SeasonSwitcher seasons={seasons} current={season.slug} section="standings" />
          }
        />

        <StandingsView seasonId={season.id} basePath="" params={params} />
      </div>
    </PageContainer>
  );
}
