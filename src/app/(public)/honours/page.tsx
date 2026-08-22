import Link from "next/link";
import { Trophy, Medal } from "lucide-react";
import { listSeasonHonours, getTitleTable, type Honour } from "@/server/public/honours";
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

export const metadata = {
  title: "Honours — VFA",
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

export default async function HonoursPage() {
  const [seasons, titles] = await Promise.all([listSeasonHonours(), getTitleTable()]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Honours</h1>
        <p className="text-fg-muted">
          Every champion, runner-up and award winner, recorded as the season
          closed — names are kept as they were at the time.
        </p>
      </div>

      {seasons.length === 0 ? (
        <EmptyState>
          No season has been closed yet. Honours appear here the moment the first
          one is.
        </EmptyState>
      ) : (
        <>
          {titles.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-xl font-bold text-fg">Most titles</h2>
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Club</TableHead>
                      <TableHead className="text-center">Titles</TableHead>
                      <TableHead className="text-center">Runners-up</TableHead>
                      <TableHead>Won</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {titles.map((row, index) => (
                      <TableRow key={row.teamSlug ?? row.teamName}>
                        <TableCell className="tnum text-fg-muted">{index + 1}</TableCell>
                        <TableCell className="font-medium text-fg">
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
              <h2 className="font-display text-xl font-bold text-fg">
                {season.seasonName}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {season.competitions.map((competition) => (
                  <div
                    key={competition.competitionId ?? "combined"}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-bg-elev p-4"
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
                      <p className="flex items-center gap-2 text-sm text-fg-muted">
                        <Medal className="size-4 shrink-0 text-fg-subtle" />
                        <Club honour={competition.runnerUp} />
                      </p>
                    ) : null}

                    {competition.topScorers.length > 0 ? (
                      <p className="text-sm text-fg-muted">
                        <span className="text-fg-subtle">
                          {competition.competitionId ? "Top scorer" : "Golden Boot"}:
                        </span>{" "}
                        <Players honours={competition.topScorers} />
                      </p>
                    ) : null}

                    {competition.topAssisters.length > 0 ? (
                      <p className="text-sm text-fg-muted">
                        <span className="text-fg-subtle">Most assists:</span>{" "}
                        <Players honours={competition.topAssisters} />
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
  );
}
