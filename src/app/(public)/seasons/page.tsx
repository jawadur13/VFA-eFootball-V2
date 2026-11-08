import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { Trophy, ChartNoAxesColumn } from "lucide-react";
import { listSeasons } from "@/server/public/seasons";
import { listSeasonHonours, getTitleTable } from "@/server/public/honours";
import { getRecords } from "@/server/public/records";
import { EmptyState } from "@/components/public/empty-state";
import { TeamCrest } from "@/components/public/team-crest";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Seasons",
  description:
    "Every VFA season, live and archived: what was played, who won it, and where to read the rest.",
};

const nf = new Intl.NumberFormat("en-GB");

/**
 * The way into the archive.
 *
 * It was eight links. With seven seasons of imported results behind it, the
 * page that lists them is the first thing anyone looking for old football
 * lands on, so it says what is in there before making you click: how much was
 * played, who has won the most, and how much of each season survived.
 */
export default async function SeasonsIndexPage() {
  const [seasons, honours, titles, records] = await Promise.all([
    listSeasons(),
    listSeasonHonours(),
    getTitleTable(),
    getRecords(),
  ]);

  const championsOf = new Map(
    honours.map((season) => [
      season.seasonSlug,
      season.competitions
        .filter((c) => c.champion)
        .map((c) => `${c.competitionCode ?? ""} ${c.champion!.subjectName}`.trim()),
    ]),
  );

  const playedIn = new Map(records.seasons.map((season) => [season.slug, season]));
  const shown = seasons.filter((season) => season.status !== "upcoming");

  // The crest comes from the club, the count from the awards — an honour is
  // written with the name the club carried that season and nothing else.
  const crestOf = new Map(records.clubs.map((club) => [club.slug, club.logo]));
  const mostTitled = titles.filter((row) => row.titles > 0).slice(0, 5);

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Seasons"
          description={
            <>
              {records.coverage.seasons} seasons of football on record —{" "}
              {nf.format(records.coverage.matches)} matches and{" "}
              {nf.format(records.coverage.goals)} goals. The live season sits on the normal
              pages; closed ones keep their own permanent addresses here.
            </>
          }
        />

        {/* Where to go if you came for the sweep rather than one season. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/records"
            className="flex items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
          >
            <ChartNoAxesColumn className="size-5 shrink-0 text-fg-subtle" />
            <span className="flex min-w-0 flex-col">
              <span className="text-body font-medium text-fg">All-time records</span>
              <span className="text-small text-fg-muted">
                Every club ranked, the biggest wins, the most dominant sides
              </span>
            </span>
          </Link>
          <Link
            href="/honours"
            className="flex items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
          >
            <Trophy className="size-5 shrink-0 text-fg-subtle" />
            <span className="flex min-w-0 flex-col">
              <span className="text-body font-medium text-fg">Honours</span>
              <span className="text-small text-fg-muted">
                Champions and award winners, season by season
              </span>
            </span>
          </Link>
        </div>

        {mostTitled.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-display text-fg">Most decorated</h2>
            <div className="flex flex-wrap gap-2">
              {mostTitled.map((row) => (
                <Link
                  key={row.teamSlug ?? row.teamName}
                  href={row.teamSlug ? `/teams/${row.teamSlug}` : "/honours"}
                  className="flex items-center gap-2 rounded-full bg-bg-elev py-1.5 pr-4 pl-2 shadow-e1 transition-colors hover:bg-bg-hover"
                >
                  <TeamCrest
                    name={row.teamName}
                    logoUrl={crestOf.get(row.teamSlug) ?? null}
                    size={24}
                  />
                  <span className="text-body text-fg">{row.teamName}</span>
                  <span className="text-body font-display tabular-nums text-fg-muted">
                    {row.titles}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h2 className="text-subtitle font-display text-fg">Every season</h2>
          {shown.length === 0 ? (
            <EmptyState>No season has started yet.</EmptyState>
          ) : (
            <div className="flex flex-col gap-3">
              {shown.map((season) => {
                const champions = championsOf.get(season.slug) ?? [];
                const played = playedIn.get(season.slug);
                return (
                  <Link
                    key={season.id}
                    href={season.status === "active" ? "/" : `/seasons/${season.slug}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors hover:bg-bg-hover"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-subtitle font-display text-fg">
                          {season.name}
                        </span>
                        <Badge variant={season.status === "active" ? "default" : "outline"}>
                          {season.status === "active" ? "live" : "archived"}
                        </Badge>
                      </span>
                      {/*
                        What is actually in there, rather than a date range that
                        says nothing about whether the season survived.
                      */}
                      <span className="text-body text-fg-muted">
                        {played
                          ? `${played.matches} matches · ${nf.format(played.goals)} goals · ${played.goalsPerMatch.toFixed(2)} a match`
                          : "Results not on record"}
                      </span>
                    </div>
                    {champions.length > 0 ? (
                      <span className="flex flex-wrap gap-1.5">
                        {champions.map((champion) => (
                          <Badge key={champion} variant="secondary">
                            {champion}
                          </Badge>
                        ))}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
