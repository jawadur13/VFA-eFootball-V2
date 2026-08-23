import Link from "next/link";
import { listCompetitions } from "@/server/public/competitions";
import { listTeams } from "@/server/public/teams";
import { getLeaderboard, parseMetric, METRIC_LABEL } from "@/server/public/stats";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { StatsFilters } from "@/components/public/season/stats-filters";
import {
  Table,
  TableBody,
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

  const [competitions, teams, all] = await Promise.all([
    listCompetitions(seasonId),
    listTeams(),
    getLeaderboard({ seasonId, competitionId, teamId, metric }),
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
            : `No ${METRIC_LABEL[metric].toLowerCase()} recorded yet.`}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Player</TableHead>
                <TableHead>Club</TableHead>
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
                  </TableCell>
                  <TableCell>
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
        </div>
      )}
    </>
  );
}
