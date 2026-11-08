import Link from "next/link";
import { listCompetitions } from "@/server/public/competitions";
import { listTeams } from "@/server/public/teams";
import {
  getLeaderboard,
  parseMetric,
  seasonHasPlayerStats,
  METRIC_LABEL,
} from "@/server/public/stats";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { StatsFilters } from "@/components/public/season/stats-filters";
import { Surface } from "@/components/ui/surface";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { matchesText } from "@/lib/filter";

/** Leaderboards for one season — live or archived. */
export async function StatsView({
  seasonId,
  params,
}: {
  seasonId: string;
  params: { competition?: string; metric?: string; team?: string; q?: string };
}) {
  const metric = parseMetric(params.metric);
  const competitionId =
    params.competition && params.competition !== "all" ? params.competition : null;
  const teamId = params.team && params.team !== "all" ? params.team : null;

  const [competitions, teams, all, hasPlayerStats] = await Promise.all([
    listCompetitions(seasonId),
    listTeams(),
    getLeaderboard({ seasonId, competitionId, teamId, metric }),
    seasonHasPlayerStats(seasonId),
  ]);

  // The club as well: "who is scoring for Real Madrid" is the same question
  // asked from the other end.
  const q = (params.q ?? "").trim();
  const rows = all.filter((row) => matchesText([row.playerName, row.teamName], q));

  return (
    <>
      <StatsFilters
        competitions={competitions.map((c) => ({
          value: c.id,
          label: `${c.code} — ${c.name}`,
        }))}
        teams={teams.map((t) => ({ value: t.id, label: t.name }))}
      />

      {rows.length === 0 ? (
        <EmptyState>
          {q
            ? `No player on this leaderboard matches "${q}".`
            : hasPlayerStats
              ? `No ${METRIC_LABEL[metric].toLowerCase()} recorded yet.`
              : /*
                  An older season, run before goals and assists were kept per
                  match. "No goals recorded yet" would say the season had none
                  in it, which is a lie about a season that was played.
                */
                "Goals and assists were not recorded for this season, so there is no leaderboard for it. The results and the final tables are complete."}
        </EmptyState>
      ) : (
        <Surface pad="none" className="overflow-x-auto">
          <Table>
            <TableCaption className="sr-only">
              Player leaderboard: {METRIC_LABEL[metric].toLowerCase()}
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead className="hidden sm:table-cell">Club</TableHead>
                <TableHead className="text-center">{METRIC_LABEL[metric]}</TableHead>
                <TableHead className="text-center">G</TableHead>
                <TableHead className="text-center">A</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.playerId}>
                  <TableCell className="tnum text-fg-muted">{index + 1}</TableCell>
                  <TableCell>
                    <Link
                      href={`/players/${row.playerId}`}
                      className="font-medium text-fg hover:underline"
                    >
                      {row.playerName}
                    </Link>
                    <span className="block text-small text-fg-muted sm:hidden">
                      {row.teamName}
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {row.teamSlug ? (
                      <Link
                        href={`/teams/${row.teamSlug}`}
                        className="flex items-center gap-2 text-fg-muted hover:underline"
                      >
                        <TeamCrest name={row.teamName} logoUrl={row.teamLogo} size={18} />
                        {row.teamName}
                      </Link>
                    ) : (
                      <span className="text-fg-muted">{row.teamName}</span>
                    )}
                  </TableCell>
                  <TableCell className="tnum text-center font-semibold text-fg">
                    {row[metric]}
                  </TableCell>
                  <TableCell className="tnum text-center text-fg-muted">
                    {row.goals}
                  </TableCell>
                  <TableCell className="tnum text-center text-fg-muted">
                    {row.assists}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Surface>
      )}
    </>
  );
}
