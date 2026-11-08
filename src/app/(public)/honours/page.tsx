import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { Trophy, Medal } from "lucide-react";
import { listSeasonHonours, getTitleTable, type Honour } from "@/server/public/honours";
import { getAllCompetitionAwards } from "@/server/public/awards";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";

export const metadata = {
  title: "Honours",
  description: "Champions, runners-up and award winners from every VFA season.",
};

/** A club that still exists links to its page; a departed one is plain text. */
function Club({ honour }: { honour: Honour }) {
  return honour.teamSlug ? (
    <Link href={`/teams/${honour.teamSlug}`} className="hover:underline">
      {honour.subjectName}
    </Link>
  ) : (
    <>{honour.subjectName}</>
  );
}

function Players({ honours }: { honours: Honour[] }) {
  return (
    <>
      {honours.map((honour, index) => (
        <span key={`${honour.playerId}-${index}`}>
          {index > 0 ? ", " : ""}
          {honour.playerId ? (
            <Link href={`/players/${honour.playerId}`} className="hover:underline">
              {honour.subjectName}
            </Link>
          ) : (
            honour.subjectName
          )}
          {honour.value !== null ? (
            <span className="text-fg-subtle"> ({honour.value})</span>
          ) : null}
        </span>
      ))}
    </>
  );
}

export default async function HonoursPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const [allSeasons, allTitles, players] = await Promise.all([
    listSeasonHonours(),
    getTitleTable(),
    getAllCompetitionAwards(),
  ]);

  /*
    "What has this club ever won" is the question this page is asked, and
    before this it meant reading every season in turn. A season survives if
    anything in it names the club; the roll of titles narrows to it too.
  */
  const named = (honour: { subjectName: string } | null) =>
    honour !== null && matchesText([honour.subjectName], q);

  const seasons = q
    ? allSeasons
        .map((season) => ({
          ...season,
          competitions: season.competitions.filter(
            (competition) =>
              named(competition.champion) ||
              named(competition.runnerUp) ||
              competition.topScorers.some(named) ||
              competition.topAssisters.some(named) ||
              // The player of the tournament is on this page too, so a search
              // for their name has to find the season they won it in.
              matchesText(
                [
                  competition.competitionId
                    ? (players.get(competition.competitionId)?.playerName ?? "")
                    : "",
                ],
                q,
              ) ||
              matchesText([competition.competitionName], q),
          ),
        }))
        .filter((season) => season.competitions.length > 0)
    : allSeasons;

  const titles = q
    ? allTitles.filter((row) => matchesText([row.teamName], q))
    : allTitles;

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Honours"
          description={
            q
              ? `${seasons.length} of ${allSeasons.length} seasons mention "${q}".`
              : "Every champion, runner-up and award winner, recorded as the season closed — names are kept as they were at the time."
          }
        />

        <FilterBar params={["q"]} search={<SearchInput placeholder="Search a club or a player" />} />

        {seasons.length === 0 ? (
          <EmptyState>
            {q
              ? `Nothing in the honours mentions "${q}".`
              : "No season has been closed yet. Honours appear here the moment the first one is."}
          </EmptyState>
        ) : (
          <>
            {titles.length > 0 ? (
              <section className="flex flex-col gap-3">
                <h2 className="text-subtitle font-display text-fg">Most titles</h2>
                <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="sticky left-0 z-10 w-10 bg-bg-elev">#</TableHead>
                        <TableHead className="sticky left-10 z-10 bg-bg-elev">Club</TableHead>
                        <TableHead className="text-center">Titles</TableHead>
                        <TableHead className="text-center">Runners-up</TableHead>
                        <TableHead>Won</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {titles.map((row, index) => (
                        <TableRow key={row.teamSlug ?? row.teamName}>
                          <TableCell className="tnum sticky left-0 z-10 bg-bg-elev text-fg-muted">{index + 1}</TableCell>
                          <TableCell className="sticky left-10 z-10 bg-bg-elev font-medium text-fg">
                            {row.teamSlug ? (
                              <Link
                                href={`/teams/${row.teamSlug}`}
                                className="hover:underline"
                              >
                                {row.teamName}
                              </Link>
                            ) : (
                              row.teamName
                            )}
                          </TableCell>
                          <TableCell className="tnum text-center font-semibold text-fg">
                            {row.titles}
                          </TableCell>
                          <TableCell className="tnum text-center text-fg-muted">
                            {row.runnersUp}
                          </TableCell>
                          <TableCell>
                            <span className="flex flex-wrap gap-1">
                              {Object.entries(row.byCode)
                                .sort(([a], [b]) => a.localeCompare(b))
                                .map(([code, count]) => (
                                  <Badge key={code} variant="outline">
                                    {code} ×{count}
                                  </Badge>
                                ))}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>
            ) : null}

            {seasons.map((season) => (
              <section key={season.seasonSlug} className="flex flex-col gap-3">
                <h2 className="text-subtitle font-display text-fg">{season.seasonName}</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {season.competitions.map((competition) => (
                    <div
                      key={competition.competitionId ?? "combined"}
                      className="flex flex-col gap-2 rounded-xl bg-bg-elev shadow-e1 p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-fg">
                          {competition.competitionName}
                        </span>
                        {competition.competitionCode ? (
                          <Badge variant="outline">{competition.competitionCode}</Badge>
                        ) : null}
                      </div>

                      {competition.champion ? (
                        <p className="flex items-center gap-2 text-fg-body">
                          <Trophy className="size-4 shrink-0 text-warning" />
                          <span className="font-medium">
                            <Club honour={competition.champion} />
                          </span>
                        </p>
                      ) : null}

                      {competition.runnerUp ? (
                        <p className="flex items-center gap-2 text-body text-fg-muted">
                          <Medal className="size-4 shrink-0 text-fg-subtle" />
                          <Club honour={competition.runnerUp} />
                        </p>
                      ) : null}

                      {competition.topScorers.length > 0 ? (
                        <p className="text-body text-fg-muted">
                          <span className="text-fg-subtle">
                            {competition.competitionId ? "Top scorer" : "Golden Boot"}:
                          </span>{" "}
                          <Players honours={competition.topScorers} />
                        </p>
                      ) : null}

                      {competition.topAssisters.length > 0 ? (
                        <p className="text-body text-fg-muted">
                          <span className="text-fg-subtle">Most assists:</span>{" "}
                          <Players honours={competition.topAssisters} />
                        </p>
                      ) : null}

                      {competition.competitionId &&
                      players.get(competition.competitionId) ? (
                        <p className="text-body text-fg-muted">
                          <span className="text-fg-subtle">Player of the tournament:</span>{" "}
                          <Link
                            href={`/players/${players.get(competition.competitionId)!.playerId}`}
                            className="hover:underline"
                          >
                            {players.get(competition.competitionId)!.playerName}
                          </Link>
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </PageContainer>
  );
}
