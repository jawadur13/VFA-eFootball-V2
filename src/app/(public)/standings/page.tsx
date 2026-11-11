import { getCurrentSeason, listSwitchableSeasons } from "@/server/public/seasons";
import { PageContainer } from "@/components/ui/page-container";
import { StandingsView } from "@/components/public/season/standings-view";
import { SeasonSwitcher } from "@/components/public/season/season-switcher";
import { OffSeason } from "@/components/public/off-season";
import { PageHeader } from "@/components/ui/page-header";
import { SeasonPartnerLine } from "@/components/sponsor/partner";
import { seasonPartnerShown } from "@/lib/sponsor";

export const metadata = { title: "Standings" };

export default async function StandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; competition?: string }>;
}) {
  const season = await getCurrentSeason();
  if (!season) {
    return <OffSeason route="standings" />;
  }

  const [params, seasons] = await Promise.all([searchParams, listSwitchableSeasons()]);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Standings"
          description={
            <>
              League and group tables — {season.name}.
              {seasonPartnerShown(season) ? (
                <SeasonPartnerLine n={season.number} className="mt-1 flex" />
              ) : null}
            </>
          }
          action={
            <SeasonSwitcher seasons={seasons} current={season.slug} section="standings" />
          }
        />

        <StandingsView seasonId={season.id} basePath="" params={params} />
      </div>
    </PageContainer>
  );
}
