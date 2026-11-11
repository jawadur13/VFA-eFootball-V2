import Link from "next/link";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { PageContainer } from "@/components/ui/page-container";
import { Star } from "lucide-react";
import { getCurrentSeason } from "@/server/public/seasons";
import { listGameweeks } from "@/server/public/gameweeks";
import { getGameweekMatches } from "@/server/public/matches";
import { getSeasonGameweekAwards } from "@/server/public/awards";
import { MatchCard } from "@/components/public/match-card";
import { EmptyState } from "@/components/public/empty-state";
import { OffSeason } from "@/components/public/off-season";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { listCompetitions } from "@/server/public/competitions";
import { matchesText } from "@/lib/filter";
import { formatLeague } from "@/lib/league-time";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Gameweeks" };

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; competition?: string }>;
}) {
  const params = await searchParams;
  const season = await getCurrentSeason();
  if (!season) {
    return <OffSeason route="schedule" />;
  }

  const [gameweeks, all, competitions, awards] = await Promise.all([
    listGameweeks(season.id),
    getGameweekMatches(season.id),
    listCompetitions(season.id),
    getSeasonGameweekAwards(season.id),
  ]);

  const q = (params.q ?? "").trim();
  const matches = all.filter((match) => {
    if (params.competition && match.competitionCode !== params.competition) return false;
    return matchesText([match.homeName, match.awayName], q);
  });
  const filtered = Boolean(q || params.competition);

  const byGameweek = new Map<number, typeof matches>();
  for (const match of matches) {
    if (match.gameweekNumber === null) continue;
    const list = byGameweek.get(match.gameweekNumber) ?? [];
    list.push(match);
    byGameweek.set(match.gameweekNumber, list);
  }

  const formatDeadline = (iso: string) =>
    formatLeague(iso, "datetime");

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Gameweeks"
          description={
            <>
              {season.name} — every competition on one calendar, with each Gameweek&apos;s
              submission deadline.
            </>
          }
        />

        <FilterBar params={["q", "competition"]} search={<SearchInput placeholder="Search by club" />}>
          <FilterSelect
            param="competition"
            allLabel="All competitions"
            label="Competition"
            options={competitions.map((competition) => ({
              value: competition.code,
              label: competition.name,
            }))}
          />
        </FilterBar>

        {gameweeks.length > 0 && q && matches.length === 0 ? (
          <SearchNoMatches query={q} noun="matches" filtered={Boolean(params.competition)} />
        ) : gameweeks.length === 0 || (filtered && matches.length === 0) ? (
          <EmptyState>
            {params.competition ? (
              "No match in the calendar matches those filters."
            ) : (
              <>
                No Gameweeks scheduled yet.{" "}
                <Link href="/competitions" className="text-accent-blue hover:underline">
                  The competitions
                </Link>{" "}
                are set up first.
              </>
            )}
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-8">
            {gameweeks.map((gw) => {
              const list = byGameweek.get(gw.number) ?? [];
              return (
                <section key={gw.id} className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-subtitle font-display text-fg">
                      Gameweek {gw.number}
                      {gw.name ? (
                        <span className="font-normal text-fg-muted"> — {gw.name}</span>
                      ) : null}
                    </h2>
                    {gw.is_current ? <Badge>Current</Badge> : null}
                    <Badge variant={gw.status === "completed" ? "secondary" : "outline"}>
                      {gw.status === "completed" ? "Completed" : "Active"}
                    </Badge>
                    <span className="text-body text-fg-subtle">
                      Deadline {formatDeadline(gw.deadline)}
                    </span>
                  </div>

                  {/*
                    The calendar doubles as the list of past winners, which is
                    why player of the week needed no page of its own.
                  */}
                  {awards.get(gw.id) ? (
                    <Link
                      href={`/players/${awards.get(gw.id)!.playerId}`}
                      className="flex flex-wrap items-center gap-2 text-body text-fg-muted hover:text-fg"
                    >
                      <Star className="size-4 shrink-0 text-warning" aria-hidden="true" />
                      <span className="text-fg">{awards.get(gw.id)!.playerName}</span>
                      <span className="text-small">
                        player of the week
                        {awards.get(gw.id)!.teamName
                          ? ` · ${awards.get(gw.id)!.teamName}`
                          : ""}
                      </span>
                    </Link>
                  ) : null}
                  {list.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {list.map((m) => (
                        <MatchCard key={m.id} match={m} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-body text-fg-subtle">
                      {filtered
                        ? "Nothing in this Gameweek matches those filters."
                        : "No matches assigned to this Gameweek yet."}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
      <FloatingBackToTop />
    </PageContainer>
  );
}
