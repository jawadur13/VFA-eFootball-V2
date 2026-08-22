import Link from "next/link";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { listTeams } from "@/server/public/teams";
import { getLeaderboard, parseMetric, METRIC_LABEL } from "@/server/public/stats";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { StatsFilters } from "./stats-filters";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Stats — VFA" };

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ competition?: string; metric?: string; team?: string }>;
}) {
  const params = await searchParams;
  const metric = parseMetric(params.metric);
  const competitionId = params.competition && params.competition !== "all" ? params.competition : null;
  const teamId = params.team && params.team !== "all" ? params.team : null;

  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const [competitions, teams, rows] = await Promise.all([
    listCompetitions(season.id),
    listTeams(),
    getLeaderboard({ seasonId: season.id, competitionId, teamId, metric }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Statistics</h1>
        <p className="text-fg-muted">
          Top scorers, assisters and goal involvement — {season.name}, per
          competition or combined.
        </p>
      </div>

      <StatsFilters
        competitions={competitions.map((c) => ({
          value: c.id,
          label: `${c.code} — ${c.name}`,
        }))}
        teams={teams.map((t) => ({ value: t.id, label: t.name }))}
        metric={metric}
        competition={competitionId ?? "all"}
        team={teamId ?? "all"}
      />

      {rows.length === 0 ? (
        <EmptyState>
          No {METRIC_LABEL[metric].toLowerCase()} recorded yet.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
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
    </div>
  );
}
